import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { hashPassword } from "../../../packages/auth/src/password";
import { createPostgresSession, revokePostgresSession } from "../../../packages/auth/src/postgres-sessions";
import { dbSessionOpaque, hashDbSessionToken } from "../../../packages/auth/src/db-session";
import { signSession } from "../../../packages/auth/src/session";
import { testDatabaseUrl } from "./test-database";

const database = "payload_cms_session";
const secretHex = "ce".repeat(32);

process.env.DATABASE_URL = testDatabaseUrl(database, "payload:payload_local_test");
process.env.PAYLOAD_SECRET = "cms-session-test-secret-not-production";
process.env.SNICOL_AUTH_SECRET = secretHex;
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.DATABASE_URL_UNPOOLED;

function run(command: string, args: readonly string[]) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.status === 0) return result;
  const detail = `${result.stderr}${result.stdout}`;
  if (detail.includes("already exists")) return result;
  throw new Error(detail.trim() || `${command} failed`);
}

function ensureDatabase() {
  run("psql", [
    testDatabaseUrl("payload_test", "payload:payload_local_test"),
    "-v",
    "ON_ERROR_STOP=1",
    "-c",
    `CREATE DATABASE ${database}`,
  ]);
  const migrated = spawnSync("pnpm", ["exec", "payload", "migrate"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    encoding: "utf8",
    env: process.env,
  });
  if (migrated.status !== 0) {
    throw new Error(`${migrated.stderr}${migrated.stdout}`.trim() || "payload migrate failed");
  }
}

test("the Payload session strategy follows cms access, revocation, and API keys", async () => {
  ensureDatabase();
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const { userForSession, snicolSessionStrategy } = await import("./auth/strategy");
  const { apiKeyStrategy } = await import("./auth/api-key-strategy");
  const payload = await getPayload({ config });
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const handle = `cms${Date.now().toString(36)}`;
  try {
    const owner = await pool.query<{ email: string | null }>(`SELECT email FROM auth_users WHERE handle = 'spencer'`);
    assert.equal(owner.rows[0]?.email, "spencer.nicol@gmail.com");

    const v1 = signSession(Buffer.from(secretHex, "hex"), Date.now());
    const ownerUser = await userForSession(payload, `snicol_session=${v1}`);
    assert.ok(ownerUser);
    assert.equal(ownerUser.sub, "spencer");

    const strategyOwner = await snicolSessionStrategy.authenticate({
      headers: new Headers({ cookie: `snicol_session=${v1}` }),
      payload,
    });
    assert.ok(strategyOwner.user);

    assert.equal(await userForSession(payload, null), null);
    const anonymous = await snicolSessionStrategy.authenticate({ headers: new Headers(), payload });
    assert.equal(anonymous.user, null);

    const passwordHash = await hashPassword("member-password");
    const notesMember = await pool.query<{ id: string }>(
      `INSERT INTO auth_users (handle, email, display_name, role, password_hash, active)
       VALUES ($1, $2, 'Notes Member', 'member', $3, true)
       RETURNING id`,
      [`${handle}n`, `${handle}n@example.com`, passwordHash],
    );
    const notesId = notesMember.rows[0]?.id;
    assert.ok(notesId);
    await pool.query(`INSERT INTO auth_grants (user_id, section) VALUES ($1, 'notes')`, [notesId]);
    const notesSession = await createPostgresSession({ handle: `${handle}n`, nowMs: Date.now() });
    assert.ok(notesSession);
    if (!notesSession) return;
    assert.equal(await userForSession(payload, `snicol_session=${notesSession.token}`), null);

    const cmsMember = await pool.query<{ id: string }>(
      `INSERT INTO auth_users (handle, email, display_name, role, password_hash, active)
       VALUES ($1, $2, 'CMS Member', 'member', $3, true)
       RETURNING id`,
      [`${handle}c`, `${handle}c@example.com`, passwordHash],
    );
    const cmsId = cmsMember.rows[0]?.id;
    assert.ok(cmsId);
    await pool.query(`INSERT INTO auth_grants (user_id, section) VALUES ($1, 'cms')`, [cmsId]);
    const cmsSession = await createPostgresSession({ handle: `${handle}c`, nowMs: Date.now() });
    assert.ok(cmsSession);
    if (!cmsSession) return;
    const cmsUser = await userForSession(payload, `snicol_session=${cmsSession.token}`);
    assert.ok(cmsUser);
    assert.equal(cmsUser.email.toLowerCase(), `${handle}c@example.com`);

    const opaque = dbSessionOpaque(cmsSession.token);
    assert.ok(opaque);
    if (!opaque) return;
    await revokePostgresSession(hashDbSessionToken(opaque));
    assert.equal(await userForSession(payload, `snicol_session=${cmsSession.token}`), null);

    const apiKey = await apiKeyStrategy.authenticate({
      headers: new Headers({ authorization: "Bearer not-a-real-key" }),
      payload,
    });
    assert.equal(apiKey.user, null);
    const noKey = await apiKeyStrategy.authenticate({ headers: new Headers(), payload });
    assert.equal(noKey.user, null);

    const { GET } = await import("./app/(payload)/cms/api/[...slug]/route");
    const notesAnon = await GET(new Request("https://snicol.com/cms/api/notes"), {
      params: Promise.resolve({ slug: ["notes"] }),
    });
    assert.equal(notesAnon.status === 401 || notesAnon.status === 403, true);
    const notesMemberSession = await createPostgresSession({ handle: `${handle}n`, nowMs: Date.now() });
    assert.ok(notesMemberSession);
    if (!notesMemberSession) return;
    const notesDenied = await GET(
      new Request("https://snicol.com/cms/api/notes", {
        headers: { cookie: `snicol_session=${notesMemberSession.token}` },
      }),
      { params: Promise.resolve({ slug: ["notes"] }) },
    );
    assert.equal(notesDenied.status, 403);
  } finally {
    await pool.query(`DELETE FROM auth_users WHERE handle LIKE $1`, [`${handle}%`]).catch(() => undefined);
    await pool.end();
  }
});
