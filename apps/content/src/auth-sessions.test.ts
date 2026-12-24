import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dbSessionOpaque, hashDbSessionToken } from "../../../packages/auth/src/db-session";
import { internalAuthHeader } from "../../../packages/auth/src/internal-auth";
import { createInternalSession, credentialsInternal, revokeInternalSession, verifyInternalSession } from "./internal-auth";
import { testDatabaseUrl } from "./test-database";

const database = "payload_auth_sessions";
const secretHex = "ab".repeat(32);

process.env.DATABASE_URL = testDatabaseUrl(database, "payload:payload_local_test");
process.env.PAYLOAD_SECRET = "auth-sessions-test-secret-not-production";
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
  run("psql", [testDatabaseUrl("payload_test", "payload:payload_local_test"), "-v", "ON_ERROR_STOP=1", "-c", `CREATE DATABASE ${database}`]);
  const migrated = spawnSync("pnpm", ["exec", "payload", "migrate"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    encoding: "utf8",
    env: process.env,
  });
  if (migrated.status !== 0) {
    throw new Error(`${migrated.stderr}${migrated.stdout}`.trim() || "payload migrate failed");
  }
}

function authed(path: string, body: unknown, secret = secretHex): Request {
  return new Request(`https://snicol.com${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [internalAuthHeader]: secret,
    },
    body: JSON.stringify(body),
  });
}

test("internal auth endpoints reject missing and bad secrets", async () => {
  const naked = new Request("https://snicol.com/cms/api/internal/auth/sessions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "spencer.nicol@gmail.com" }),
  });
  assert.equal((await createInternalSession(naked)).status, 401);
  assert.equal((await verifyInternalSession(authed("/cms/api/internal/auth/verify", { token: "v2.abc" }, "cd".repeat(32)))).status, 401);
  assert.equal((await revokeInternalSession(new Request("https://snicol.com/cms/api/internal/auth/revoke", { method: "POST" }))).status, 401);
  assert.equal((await credentialsInternal(new Request("https://snicol.com/cms/api/internal/auth/credentials", { method: "POST" }))).status, 401);
});

test("v2 sessions persist as hashes, verify, and revoke", async () => {
  ensureDatabase();
  const created = await createInternalSession(authed("/cms/api/internal/auth/sessions", { email: "spencer.nicol@gmail.com", userAgent: "test" }));
  assert.equal(created.status, 200);
  const payload: unknown = await created.json();
  assert.equal(typeof payload === "object" && payload !== null && "token" in payload, true);
  if (typeof payload !== "object" || payload === null || !("token" in payload) || typeof payload.token !== "string") {
    throw new Error("missing token");
  }
  const opaque = dbSessionOpaque(payload.token);
  assert.ok(opaque);
  if (!opaque) return;

  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    const stored = await pool.query<{ token_hash: string }>(`SELECT token_hash FROM auth_sessions WHERE token_hash = $1`, [
      hashDbSessionToken(opaque),
    ]);
    assert.equal(stored.rowCount, 1);
    const raw = await pool.query(`SELECT token_hash FROM auth_sessions WHERE token_hash = $1`, [opaque]);
    assert.equal(raw.rowCount, 0);

    const verified = await verifyInternalSession(authed("/cms/api/internal/auth/verify", { token: payload.token }));
    assert.equal(verified.status, 200);
    const session: unknown = await verified.json();
    assert.equal(
      typeof session === "object" && session !== null && "subject" in session && session.subject === "spencer.nicol@gmail.com",
      true,
    );

    const revoked = await revokeInternalSession(authed("/cms/api/internal/auth/revoke", { token: payload.token }));
    assert.equal(revoked.status, 204);
    const after = await verifyInternalSession(authed("/cms/api/internal/auth/verify", { token: payload.token }));
    assert.equal(after.status, 401);

    const owner = await pool.query<{ role: string; display_name: string; email: string }>(
      `SELECT role, display_name, email FROM auth_users WHERE role = 'owner'`,
    );
    assert.equal(owner.rows[0]?.role, "owner");
    assert.equal(owner.rows[0]?.display_name, "Spencer Nicol");
    assert.equal(owner.rows[0]?.email, "spencer.nicol@gmail.com");
    const index = await pool.query(`SELECT 1 FROM pg_indexes WHERE indexname = 'auth_users_email_lower_unique'`);
    assert.equal(index.rowCount, 1);
    const handleColumn = await pool.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = 'auth_users' AND column_name = 'handle'`,
    );
    assert.equal(handleColumn.rowCount, 0);
    const emailNullable = await pool.query<{ is_nullable: string }>(
      `SELECT is_nullable FROM information_schema.columns WHERE table_name = 'auth_users' AND column_name = 'email'`,
    );
    assert.equal(emailNullable.rows[0]?.is_nullable, "NO");
  } finally {
    await pool.end();
  }
});
