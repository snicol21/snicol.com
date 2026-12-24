import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { hasSectionAccess } from "./grants";
import { authenticate, logoutResponse } from "./http";
import { internalAuthAllowed, internalAuthHeader } from "./internal-auth";
import {
  createPostgresSession,
  lookupPostgresSession,
  revokePostgresSession,
} from "./postgres-sessions";
import { dbSessionOpaque, hashDbSessionToken, isDbSessionToken, ownerEmail } from "./db-session";
import { ensureEmailOnlyAuthSchema } from "./test-auth-schema";
import { sessionCookieName } from "./session";
import { verifiedSession } from "./verified-session";
import { readAuthSession } from "./session-lookup";
import { ensureOwnerPassword, resolveDatabaseUrl as resolveAuthDatabaseUrl } from "./test-db";
import { legacyHmacSessionToken } from "./test-legacy-token";

const secretHex = "ab".repeat(32);
const envKeys = [
  "SNICOL_AUTH_PASSWORD_HASH",
  "SNICOL_AUTH_SECRET",
  "DATABASE_URL",
  "CONTENT_ORIGIN",
  "NODE_ENV",
] as const;
const savedEnv = new Map<string, string | undefined>(envKeys.map((key) => [key, process.env[key]]));

function restoreEnv() {
  for (const [key, value] of savedEnv) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

afterEach(() => {
  restoreEnv();
});

async function configuredEnv() {
  delete process.env.SNICOL_AUTH_PASSWORD_HASH;
  process.env.SNICOL_AUTH_SECRET = secretHex;
}

test("hasSectionAccess lets owners into every section and never lets members into admin", () => {
  assert.equal(hasSectionAccess({ role: "owner", grants: [] }, "admin"), true);
  assert.equal(hasSectionAccess({ role: "owner", grants: [] }, "notes"), true);
  assert.equal(hasSectionAccess({ role: "member", grants: ["notes"] }, "notes"), true);
  assert.equal(hasSectionAccess({ role: "member", grants: ["notes"] }, "journal"), false);
  assert.equal(hasSectionAccess({ role: "member", grants: ["admin"] }, "admin"), false);
  assert.equal(hasSectionAccess({ role: "member", grants: ["notes", "admin"] }, "admin"), false);
  assert.equal(hasSectionAccess(undefined, "notes"), false);
});

test("legacy v1 HMAC sessions are rejected", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  const now = Date.now();
  const token = legacyHmacSessionToken(Buffer.from(secretHex, "hex"), now);
  assert.equal(await verifiedSession({ token, nowMs: now }), undefined);
  assert.equal(await readAuthSession({ token, nowMs: now }), undefined);
});

test("login does not fall back to a v1 cookie when the database is unset", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  const accepted = await authenticate({
    password: "right-password",
    email: ownerEmail,
    next: "/admin",
    forwardedFor: "203.0.113.50",
    realIp: null,
  });
  assert.equal(accepted.kind, "rejected");
});

test("internal auth rejects a missing or wrong secret", () => {
  process.env.SNICOL_AUTH_SECRET = secretHex;
  const missing = new Request("https://snicol.com/cms/api/internal/auth/verify", { method: "POST" });
  assert.equal(internalAuthAllowed(missing), false);
  const wrong = new Request("https://snicol.com/cms/api/internal/auth/verify", {
    method: "POST",
    headers: { [internalAuthHeader]: "cd".repeat(32) },
  });
  assert.equal(internalAuthAllowed(wrong), false);
  const right = new Request("https://snicol.com/cms/api/internal/auth/verify", {
    method: "POST",
    headers: { [internalAuthHeader]: secretHex },
  });
  assert.equal(internalAuthAllowed(right), true);
});

async function resolveDatabaseUrl(): Promise<string | undefined> {
  return resolveAuthDatabaseUrl();
}

test("v2 database sessions issue, verify, expire, reject inactive users, and revoke", async (t) => {
  const databaseUrl = await resolveDatabaseUrl();
  if (!databaseUrl) {
    t.skip("DATABASE_URL is unset and local Postgres is unreachable");
    return;
  }
  process.env.DATABASE_URL = databaseUrl;
  await configuredEnv();
  await ensureOwnerPassword(databaseUrl, "right-password");
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    await ensureEmailOnlyAuthSchema(pool);

    const now = Date.now();
    const issued = await createPostgresSession({ nowMs: now, userAgent: "test" });
    assert.ok(issued);
    if (!issued) return;
    assert.equal(isDbSessionToken(issued.token), true);
    const opaque = dbSessionOpaque(issued.token);
    assert.ok(opaque);
    if (!opaque) return;
    const tokenHash = hashDbSessionToken(opaque);
    const stored = await pool.query<{ token_hash: string }>(`SELECT token_hash FROM auth_sessions WHERE token_hash = $1`, [
      tokenHash,
    ]);
    assert.equal(stored.rows[0]?.token_hash, tokenHash);
    assert.equal(stored.rows[0]?.token_hash.includes(opaque), false);

    const verified = await lookupPostgresSession(tokenHash, now);
    assert.equal(verified?.subject, ownerEmail);
    assert.equal(verified?.role, "owner");
    assert.ok(verified?.sessionId);
    assert.equal((await verifiedSession({ token: issued.token, nowMs: now }))?.sessionId, verified?.sessionId);

    const accepted = await authenticate({
      password: "right-password",
      email: ownerEmail,
      next: "/admin",
      forwardedFor: "203.0.113.51",
      realIp: null,
    });
    assert.equal(accepted.kind, "accepted");
    if (accepted.kind !== "accepted") return;
    assert.equal(isDbSessionToken(accepted.cookie.value), true);

    await pool.query(`UPDATE auth_sessions SET expires_at = NOW() - interval '1 minute' WHERE token_hash = $1`, [tokenHash]);
    assert.equal(await lookupPostgresSession(tokenHash, Date.now()), undefined);

    const again = await createPostgresSession({ nowMs: Date.now() });
    assert.ok(again);
    if (!again) return;
    const againOpaque = dbSessionOpaque(again.token);
    assert.ok(againOpaque);
    if (!againOpaque) return;
    await pool.query(`UPDATE auth_users SET active = false WHERE role = 'owner'`);
    assert.equal(await lookupPostgresSession(hashDbSessionToken(againOpaque), Date.now()), undefined);
    await pool.query(`UPDATE auth_users SET active = true WHERE role = 'owner'`);

    const logoutToken = await createPostgresSession({ nowMs: Date.now() });
    assert.ok(logoutToken);
    if (!logoutToken) return;
    const logoutOpaque = dbSessionOpaque(logoutToken.token);
    assert.ok(logoutOpaque);
    if (!logoutOpaque) return;
    const logoutHash = hashDbSessionToken(logoutOpaque);
    const response = await logoutResponse(
      new Request("https://snicol.com/logout", {
        method: "POST",
        headers: { cookie: `${sessionCookieName}=${logoutToken.token}` },
      }),
    );
    assert.equal(response.status, 303);
    const cleared = response.headers.getSetCookie();
    assert.equal(cleared.some((cookie) => cookie.startsWith(`${sessionCookieName}=`) && cookie.includes("Max-Age=0")), true);
    assert.equal(cleared.some((cookie) => cookie.startsWith("payload-token=") && cookie.includes("Max-Age=0")), true);
    const revoked = await pool.query<{ revoked_at: Date | null }>(
      `SELECT revoked_at FROM auth_sessions WHERE token_hash = $1`,
      [logoutHash],
    );
    assert.ok(revoked.rows[0]?.revoked_at);
    assert.equal(await lookupPostgresSession(logoutHash, Date.now()), undefined);
    assert.equal(await revokePostgresSession(logoutHash), false);
  } finally {
    await pool.query(`UPDATE auth_users SET active = true WHERE role = 'owner'`).catch(() => undefined);
    await pool.end();
  }
});
