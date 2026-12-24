import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { hashPassword } from "./password";
import { hasSectionAccess } from "./grants";
import { authenticate, logoutResponse } from "./http";
import { internalAuthAllowed, internalAuthHeader } from "./internal-auth";
import {
  createPostgresSession,
  lookupPostgresSession,
  revokePostgresSession,
} from "./postgres-sessions";
import { dbSessionOpaque, hashDbSessionToken, isDbSessionToken } from "./db-session";
import { readSession, sessionCookieName, signSession } from "./session";
import { verifiedSession } from "./verified-session";
import { readAuthSession } from "./session-lookup";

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
  process.env.SNICOL_AUTH_PASSWORD_HASH = await hashPassword("right-password");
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

test("legacy v1 HMAC sessions stay valid", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  const now = Date.now();
  const token = signSession(Buffer.from(secretHex, "hex"), now);
  assert.equal(readSession(Buffer.from(secretHex, "hex"), token, now)?.subject, "spencer");
  assert.equal((await verifiedSession({ token, nowMs: now }))?.role, "owner");
  assert.equal((await readAuthSession({ secret: Buffer.from(secretHex, "hex"), token, nowMs: now }))?.subject, "spencer");
});

test("login falls back to a v1 cookie when the database is unset", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  const accepted = await authenticate({
    password: "right-password",
    next: "/admin",
    forwardedFor: "203.0.113.50",
    realIp: null,
  });
  assert.equal(accepted.kind, "accepted");
  if (accepted.kind !== "accepted") return;
  assert.equal(isDbSessionToken(accepted.cookie.value), false);
  assert.equal(readSession(Buffer.from(secretHex, "hex"), accepted.cookie.value, Date.now())?.subject, "spencer");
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
  const configured = process.env.DATABASE_URL?.trim() || process.env.SNICOL_AUTH_TEST_DATABASE_URL?.trim();
  if (configured) return configured;
  const fallback = "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_test";
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: fallback, max: 1, connectionTimeoutMillis: 1000 });
  try {
    await pool.query("SELECT 1");
    return fallback;
  } catch {
    return undefined;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

test("v2 database sessions issue, verify, expire, reject inactive users, and revoke", async (t) => {
  const databaseUrl = await resolveDatabaseUrl();
  if (!databaseUrl) {
    t.skip("DATABASE_URL is unset and local Postgres is unreachable");
    return;
  }
  process.env.DATABASE_URL = databaseUrl;
  await configuredEnv();
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS auth_users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        handle text NOT NULL UNIQUE,
        email text UNIQUE,
        display_name text NOT NULL,
        role text NOT NULL,
        password_hash text,
        active boolean DEFAULT true NOT NULL,
        created_at timestamptz DEFAULT now() NOT NULL,
        updated_at timestamptz DEFAULT now() NOT NULL
      );
      CREATE TABLE IF NOT EXISTS auth_sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        user_id uuid NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
        token_hash text NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz,
        created_at timestamptz DEFAULT now() NOT NULL,
        last_seen_at timestamptz DEFAULT now() NOT NULL,
        user_agent text
      );
      CREATE TABLE IF NOT EXISTS auth_grants (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        user_id uuid NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
        section text NOT NULL,
        granted_by uuid REFERENCES auth_users(id),
        created_at timestamptz DEFAULT now() NOT NULL,
        UNIQUE (user_id, section)
      );
      INSERT INTO auth_users (handle, display_name, role, active)
      VALUES ('spencer', 'Spencer Nicol', 'owner', true)
      ON CONFLICT (handle) DO UPDATE SET active = true;
    `);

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
    assert.equal(verified?.subject, "spencer");
    assert.equal(verified?.role, "owner");
    assert.ok(verified?.sessionId);
    assert.equal((await verifiedSession({ token: issued.token, nowMs: now }))?.sessionId, verified?.sessionId);

    const accepted = await authenticate({
      password: "right-password",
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
    await pool.query(`UPDATE auth_users SET active = false WHERE handle = 'spencer'`);
    assert.equal(await lookupPostgresSession(hashDbSessionToken(againOpaque), Date.now()), undefined);
    await pool.query(`UPDATE auth_users SET active = true WHERE handle = 'spencer'`);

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
    await pool.query(`UPDATE auth_users SET active = true WHERE handle = 'spencer'`).catch(() => undefined);
    await pool.end();
  }
});
