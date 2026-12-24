import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { authenticate } from "./http";
import { ownerEmail } from "./db-session";
import { verifiedSession } from "./verified-session";
import { createAdminMember } from "./postgres-admin";
import { totpAuthUri } from "./totp";
import { ensureEmailOnlyAuthSchema } from "./test-auth-schema";
import { ensureOwnerPassword, resolveDatabaseUrl as resolveAuthDatabaseUrl } from "./test-db";
import { hashPassword } from "./password";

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
  delete process.env.SNICOL_AUTH_PASSWORD_HASH;
  process.env.SNICOL_AUTH_SECRET = secretHex;
}

async function resolveDatabaseUrl(): Promise<string | undefined> {
  return resolveAuthDatabaseUrl();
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

test("blank email and the retired static password are rejected", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  process.env.SNICOL_AUTH_PASSWORD_HASH = await hashPassword("right-password");
  for (const email of [undefined, "", ownerEmail]) {
    const rejected = await authenticate({
      password: "right-password",
      email,
      next: "/admin",
      forwardedFor: "203.0.113.90",
      realIp: null,
    });
    assert.equal(rejected.kind, "rejected");
  }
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
  await ensureOwnerPassword(databaseUrl, "right-password");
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
