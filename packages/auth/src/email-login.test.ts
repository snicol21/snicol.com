import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { hashPassword } from "./password";
import { authenticate } from "./http";
import { ownerEmail } from "./db-session";
import { verifiedSession } from "./verified-session";
import { createAdminMember } from "./postgres-admin";
import { totpAuthUri } from "./totp";
import { ensureEmailOnlyAuthSchema } from "./test-auth-schema";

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

async function acceptedOwner(email: string | undefined, ip: string) {
  const result = await authenticate({
    password: "right-password",
    email,
    next: "/admin",
    forwardedFor: ip,
    realIp: null,
  });
  assert.equal(result.kind, "accepted");
  if (result.kind !== "accepted") return;
  const session = await verifiedSession({ token: result.cookie.value });
  assert.equal(session?.role, "owner");
}

test("legacy owner password still works with a blank email or the owner email", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  await acceptedOwner(undefined, "203.0.113.90");
  await acceptedOwner("", "203.0.113.91");
  await acceptedOwner("Spencer.Nicol@Gmail.com", "203.0.113.93");
});

test("non-email handle strings such as spencer are rejected", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  const rejected = await authenticate({
    password: "right-password",
    email: "spencer",
    next: "/admin",
    forwardedFor: "203.0.113.98",
    realIp: null,
  });
  assert.equal(rejected.kind, "rejected");
});

test("TOTP labels use the user email", () => {
  const uri = totpAuthUri({ email: ownerEmail, secret: "JBSWY3DPEHPK3PXP" });
  assert.equal(uri.startsWith(`otpauth://totp/${encodeURIComponent(`snicol.com:${ownerEmail}`)}`), true);
});

test("owner and member sign-in accept email without regard to case", async (t) => {
  const databaseUrl = await resolveDatabaseUrl();
  if (!databaseUrl) {
    t.skip("DATABASE_URL is unset and local Postgres is unreachable");
    return;
  }
  process.env.DATABASE_URL = databaseUrl;
  await configuredEnv();
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  const stamp = `mail${Date.now().toString(36)}`;
  try {
    await ensureEmailOnlyAuthSchema(pool);
    await acceptedOwner(ownerEmail.toUpperCase(), "203.0.113.94");

    const created = await createAdminMember({
      displayName: "Casey Member",
      email: `${stamp}@Example.com`,
      password: "member-password",
      grants: ["notes"],
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal("handle" in created.user, false);
    assert.equal(created.user.email, `${stamp}@example.com`);

    const byEmail = await authenticate({
      email: `${stamp}@example.COM`,
      password: "member-password",
      next: "/notes",
      forwardedFor: "203.0.113.97",
      realIp: null,
    });
    assert.equal(byEmail.kind, "accepted");
    if (byEmail.kind !== "accepted") return;
    assert.equal((await verifiedSession({ token: byEmail.cookie.value }))?.subject, `${stamp}@example.com`);

    const handleRejected = await authenticate({
      email: stamp,
      password: "member-password",
      next: "/notes",
      forwardedFor: "203.0.113.99",
      realIp: null,
    });
    assert.equal(handleRejected.kind, "rejected");

    const duplicate = await createAdminMember({
      displayName: "Duplicate",
      email: `${stamp}@example.com`,
      password: "member-password",
      grants: ["notes"],
    });
    assert.equal(duplicate.ok, false);
    if (!duplicate.ok) assert.equal(duplicate.status, 409);

    const invalid = await createAdminMember({
      displayName: "Invalid",
      email: "spencer",
      password: "member-password",
      grants: ["notes"],
    });
    assert.equal(invalid.ok, false);
    if (!invalid.ok) assert.equal(invalid.status, 400);
  } finally {
    await pool.query(`DELETE FROM auth_users WHERE email LIKE $1`, [`${stamp}%`]).catch(() => undefined);
    await pool.end();
  }
});
