import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { hashPassword } from "./password";
import { authenticate } from "./http";
import { ownerEmail, ownerHandle } from "./db-session";
import { verifiedSession } from "./verified-session";
import { createAdminMember } from "./postgres-admin";

const secretHex = "ab".repeat(32);
const envKeys = ["SNICOL_AUTH_PASSWORD_HASH", "SNICOL_AUTH_SECRET", "DATABASE_URL", "CONTENT_ORIGIN"] as const;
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

async function acceptedOwner(identifier: string | undefined, ip: string) {
  const result = await authenticate({
    password: "right-password",
    identifier,
    next: "/admin",
    forwardedFor: ip,
    realIp: null,
  });
  assert.equal(result.kind, "accepted");
  if (result.kind !== "accepted") return;
  const session = await verifiedSession({ token: result.cookie.value });
  assert.equal(session?.role, "owner");
  assert.equal(session?.subject, ownerHandle);
}

test("legacy owner password still works with a blank identifier, handle, or email", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  await acceptedOwner(undefined, "203.0.113.90");
  await acceptedOwner("", "203.0.113.91");
  await acceptedOwner("Spencer", "203.0.113.92");
  await acceptedOwner("Spencer.Nicol@Gmail.com", "203.0.113.93");
});

test("owner and member sign-in accept email or handle without regard to case", async (t) => {
  const databaseUrl = await resolveDatabaseUrl();
  if (!databaseUrl) {
    t.skip("DATABASE_URL is unset and local Postgres is unreachable");
    return;
  }
  process.env.DATABASE_URL = databaseUrl;
  await configuredEnv();
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  const handle = `mail${Date.now().toString(36)}`;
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
      CREATE UNIQUE INDEX IF NOT EXISTS auth_users_email_lower_unique
        ON auth_users (LOWER(email)) WHERE email IS NOT NULL;
      INSERT INTO auth_users (handle, email, display_name, role, active)
      VALUES ('spencer', '${ownerEmail}', 'Spencer Nicol', 'owner', true)
      ON CONFLICT (handle) DO UPDATE SET email = COALESCE(auth_users.email, EXCLUDED.email), active = true;
    `);

    await acceptedOwner(ownerEmail.toUpperCase(), "203.0.113.94");
    await acceptedOwner("SPENCER", "203.0.113.95");

    const created = await createAdminMember({
      handle,
      displayName: "Casey Member",
      email: `${handle}@Example.com`,
      password: "member-password",
      grants: ["notes"],
    });
    assert.equal(created.ok, true);

    const byHandle = await authenticate({
      identifier: handle.toUpperCase(),
      password: "member-password",
      next: "/notes",
      forwardedFor: "203.0.113.96",
      realIp: null,
    });
    assert.equal(byHandle.kind, "accepted");
    if (byHandle.kind !== "accepted") return;
    assert.equal((await verifiedSession({ token: byHandle.cookie.value }))?.role, "member");

    const byEmail = await authenticate({
      identifier: `${handle}@example.COM`,
      password: "member-password",
      next: "/notes",
      forwardedFor: "203.0.113.97",
      realIp: null,
    });
    assert.equal(byEmail.kind, "accepted");
    if (byEmail.kind !== "accepted") return;
    assert.equal((await verifiedSession({ token: byEmail.cookie.value }))?.subject, handle);

    const duplicate = await createAdminMember({
      handle: `${handle}b`,
      displayName: "Duplicate",
      email: `${handle}@example.com`,
      password: "member-password",
      grants: ["notes"],
    });
    assert.equal(duplicate.ok, false);
    if (!duplicate.ok) assert.equal(duplicate.status, 409);
  } finally {
    await pool.query(`DELETE FROM auth_users WHERE handle LIKE $1`, [`${handle}%`]).catch(() => undefined);
    await pool.end();
  }
});
