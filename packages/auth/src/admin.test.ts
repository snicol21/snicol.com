import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { hasSectionAccess, parseMemberGrants, sectionForPath } from "./grants";
import { authenticate } from "./http";
import { createAdminMember, listAdminUsers, revokeAdminUserSessions, updateAdminUser } from "./postgres-admin";
import { createPostgresSession, lookupPostgresSession } from "./postgres-sessions";
import { dbSessionOpaque, hashDbSessionToken, ownerEmail } from "./db-session";
import { ensureEmailOnlyAuthSchema } from "./test-auth-schema";
import { listAdminUsersResponse, createAdminUserResponse, updateAdminUserResponse } from "./admin-http";
import { sessionCookieName } from "./session";
import { verifiedSession } from "./verified-session";
import { ensureOwnerPassword, resolveDatabaseUrl as resolveAuthDatabaseUrl } from "./test-db";
import { legacyHmacSessionToken } from "./test-legacy-token";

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

test("member grants reject admin and unknown sections", () => {
  assert.deepEqual(parseMemberGrants(["notes", "cms"]), ["notes", "cms"]);
  assert.equal(parseMemberGrants(["admin"]), undefined);
  assert.equal(parseMemberGrants(["notes", "admin"]), undefined);
  assert.equal(parseMemberGrants(["billing"]), undefined);
  assert.equal(sectionForPath("/admin"), "admin");
  assert.equal(sectionForPath("/api/admin/users"), "admin");
  assert.equal(sectionForPath("/notes/today"), "notes");
  assert.equal(sectionForPath("/cms/api/journal/1"), "journal");
  assert.equal(sectionForPath("/cms/collections/posts"), "cms");
  assert.equal(hasSectionAccess({ role: "member", grants: ["notes"] }, "cms"), false);
});

test("legacy owner password login and v1 cookies no longer issue or accept a session", async () => {
  await configuredEnv();
  delete process.env.DATABASE_URL;
  process.env.CONTENT_ORIGIN = "http://127.0.0.1:9";
  const accepted = await authenticate({
    password: "right-password",
    email: ownerEmail,
    next: "/admin",
    forwardedFor: "203.0.113.80",
    realIp: null,
  });
  assert.equal(accepted.kind, "rejected");
  const v1 = legacyHmacSessionToken(Buffer.from(secretHex, "hex"), Date.now());
  assert.equal(await verifiedSession({ token: v1 }), undefined);
});

test("admin APIs reject anonymous and v1 sessions", async () => {
  await configuredEnv();
  const anonymous = await listAdminUsersResponse(new Request("https://snicol.com/api/admin/users"));
  assert.equal(anonymous.status, 401);

  const v1 = legacyHmacSessionToken(Buffer.from(secretHex, "hex"), Date.now());
  const legacy = await listAdminUsersResponse(
    new Request("https://snicol.com/api/admin/users", {
      headers: { cookie: `${sessionCookieName}=${v1}` },
    }),
  );
  assert.equal(legacy.status, 401);
});

test("admin user create, grants, self-lockout, and session revoke", async (t) => {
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
  const stamp = `member${Date.now().toString(36)}`;
  const memberEmail = `${stamp}@example.com`;
  try {
    await ensureEmailOnlyAuthSchema(pool);

    const rejectedAdmin = await createAdminMember({
      displayName: "Alex",
      email: memberEmail,
      password: "member-password",
      grants: ["admin"],
    });
    assert.equal(rejectedAdmin.ok, false);

    const created = await createAdminMember({
      displayName: "Alex Member",
      email: memberEmail,
      password: "member-password",
      grants: ["notes"],
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.user.role, "member");
    assert.deepEqual(created.user.grants, ["notes"]);
    assert.equal("password_hash" in created.user, false);
    assert.equal("handle" in created.user, false);

    const listed = await listAdminUsers();
    assert.ok(listed?.some((user) => user.email === memberEmail));
    const listedJson = JSON.stringify(listed);
    assert.equal(listedJson.includes("password_hash"), false);
    assert.equal(listedJson.includes("secret_encrypted"), false);
    assert.equal(listedJson.includes("handle"), false);

    const updated = await updateAdminUser({ id: created.user.id, grants: ["notes", "journal"] });
    assert.equal(updated.ok, true);
    if (updated.ok) assert.deepEqual([...updated.user.grants].sort(), ["journal", "notes"]);

    const owner = listed?.find((user) => user.role === "owner" || user.email === ownerEmail);
    assert.ok(owner);
    if (!owner) return;
    const selfLock = await updateAdminUser({ id: owner.id, active: false, actorId: owner.id });
    assert.equal(selfLock.ok, false);
    if (!selfLock.ok) assert.equal(selfLock.error, "self-lockout");

    const memberLogin = await authenticate({
      email: memberEmail,
      password: "member-password",
      next: "/admin",
      forwardedFor: "203.0.113.81",
      realIp: null,
    });
    assert.equal(memberLogin.kind, "accepted");
    if (memberLogin.kind !== "accepted") return;
    assert.equal(memberLogin.location, "/account/security");
    const memberSession = await verifiedSession({ token: memberLogin.cookie.value });
    assert.equal(memberSession?.role, "member");
    assert.equal(hasSectionAccess(memberSession, "notes"), true);
    assert.equal(hasSectionAccess(memberSession, "admin"), false);

    const memberApi = await listAdminUsersResponse(
      new Request("https://snicol.com/api/admin/users", {
        headers: { cookie: `${sessionCookieName}=${memberLogin.cookie.value}` },
      }),
    );
    assert.equal(memberApi.status, 403);

    const ownerLogin = await authenticate({
      password: "right-password",
      email: ownerEmail,
      next: "/admin",
      forwardedFor: "203.0.113.82",
      realIp: null,
    });
    assert.equal(ownerLogin.kind, "accepted");
    if (ownerLogin.kind !== "accepted") return;
    const ownerList = await listAdminUsersResponse(
      new Request("https://snicol.com/api/admin/users", {
        headers: { cookie: `${sessionCookieName}=${ownerLogin.cookie.value}` },
      }),
    );
    assert.equal(ownerList.status, 200);
    const ownerBody: unknown = await ownerList.json();
    assert.equal(JSON.stringify(ownerBody).includes("password_hash"), false);

    const createdViaApi = await createAdminUserResponse(
      new Request("https://snicol.com/api/admin/users", {
        method: "POST",
        headers: {
          cookie: `${sessionCookieName}=${ownerLogin.cookie.value}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          display_name: "Blair",
          email: `${stamp}b@example.com`,
          grants: ["cms"],
          password: "blair-password",
        }),
      }),
    );
    assert.equal(createdViaApi.status, 201);
    const createdViaApiBody: unknown = await createdViaApi.json();
    assert.equal(JSON.stringify(createdViaApiBody).includes("handle"), false);

    const invalidEmail = await createAdminUserResponse(
      new Request("https://snicol.com/api/admin/users", {
        method: "POST",
        headers: {
          cookie: `${sessionCookieName}=${ownerLogin.cookie.value}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          display_name: "Nope",
          email: "spencer",
          grants: ["notes"],
        }),
      }),
    );
    assert.equal(invalidEmail.status, 400);

    const duplicateEmail = await createAdminUserResponse(
      new Request("https://snicol.com/api/admin/users", {
        method: "POST",
        headers: {
          cookie: `${sessionCookieName}=${ownerLogin.cookie.value}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          display_name: "Dup",
          email: memberEmail,
          grants: ["notes"],
        }),
      }),
    );
    assert.equal(duplicateEmail.status, 409);

    const grantAdmin = await updateAdminUserResponse(
      new Request(`https://snicol.com/api/admin/users/${created.user.id}`, {
        method: "PATCH",
        headers: {
          cookie: `${sessionCookieName}=${ownerLogin.cookie.value}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ grants: ["admin"] }),
      }),
      created.user.id,
    );
    assert.equal(grantAdmin.status, 400);

    const issued = await createPostgresSession({ email: memberEmail, nowMs: Date.now() });
    assert.ok(issued);
    if (!issued) return;
    const opaque = dbSessionOpaque(issued.token);
    assert.ok(opaque);
    if (!opaque) return;
    const tokenHash = hashDbSessionToken(opaque);
    assert.ok(await lookupPostgresSession(tokenHash, Date.now()));

    const disabled = await updateAdminUser({ id: created.user.id, active: false });
    assert.equal(disabled.ok, true);
    assert.equal(await lookupPostgresSession(tokenHash, Date.now()), undefined);

    await updateAdminUser({ id: created.user.id, active: true });
    const again = await createPostgresSession({ email: memberEmail, nowMs: Date.now() });
    assert.ok(again);
    if (!again) return;
    const againOpaque = dbSessionOpaque(again.token);
    assert.ok(againOpaque);
    if (!againOpaque) return;
    const revoked = await revokeAdminUserSessions(created.user.id);
    assert.equal(revoked.ok, true);
    assert.equal(await lookupPostgresSession(hashDbSessionToken(againOpaque), Date.now()), undefined);
  } finally {
    await pool.query(`DELETE FROM auth_users WHERE email LIKE $1`, [`${stamp}%`]).catch(() => undefined);
    await pool.query(`UPDATE auth_users SET active = true WHERE role = 'owner'`).catch(() => undefined);
    await pool.end();
  }
});
