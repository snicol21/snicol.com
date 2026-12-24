import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { internalAuthHeader } from "../../../packages/auth/src/internal-auth";
import { adminInternal, credentialsInternal } from "./internal-auth";
import { testDatabaseUrl } from "./test-database";

const database = "payload_auth_admin";
const secretHex = "ab".repeat(32);

process.env.DATABASE_URL = testDatabaseUrl(database, "payload:payload_local_test");
process.env.PAYLOAD_SECRET = "auth-admin-test-secret-not-production";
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

function authed(body: unknown, secret = secretHex): Request {
  return new Request("https://snicol.com/cms/api/internal/admin", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [internalAuthHeader]: secret,
    },
    body: JSON.stringify(body),
  });
}

test("internal admin endpoints reject missing secrets and never return hashes", async () => {
  assert.equal((await adminInternal(new Request("https://snicol.com/cms/api/internal/admin", { method: "POST" }))).status, 401);
  ensureDatabase();
  const listed = await adminInternal(authed({ op: "list-users" }));
  assert.equal(listed.status, 200);
  const payload = await listed.text();
  assert.equal(payload.includes("password_hash"), false);
  assert.equal(payload.includes("token_hash"), false);
  assert.equal(payload.includes("secret_encrypted"), false);
  assert.equal(payload.includes("handle"), false);

  const stamp = Date.now().toString(36);
  const created = await adminInternal(
    authed({
      op: "create-user",
      display_name: "Casey",
      email: `casey-${stamp}@example.com`,
      password: "casey-password",
      grants: ["journal"],
    }),
  );
  assert.equal(created.status, 201);
  const createdBody: unknown = await created.json();
  assert.equal(JSON.stringify(createdBody).includes("password_hash"), false);
  assert.equal(JSON.stringify(createdBody).includes("handle"), false);

  const invalidEmail = await adminInternal(
    authed({
      op: "create-user",
      display_name: "Nope",
      email: "spencer",
      grants: ["notes"],
    }),
  );
  assert.equal(invalidEmail.status, 400);

  const duplicate = await adminInternal(
    authed({
      op: "create-user",
      display_name: "Casey Two",
      email: `casey-${stamp}@example.com`,
      grants: ["notes"],
    }),
  );
  assert.equal(duplicate.status, 409);

  const badGrant = await adminInternal(
    authed({
      op: "create-user",
      display_name: "Drew",
      email: `drew-${stamp}@example.com`,
      grants: ["admin"],
    }),
  );
  assert.equal(badGrant.status, 400);

  const verify = await credentialsInternal(
    new Request("https://snicol.com/cms/api/internal/auth/credentials", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [internalAuthHeader]: secretHex,
      },
      body: JSON.stringify({ op: "verify-password", email: `casey-${stamp}@example.com`, password: "casey-password" }),
    }),
  );
  assert.equal(verify.status, 200);
});
