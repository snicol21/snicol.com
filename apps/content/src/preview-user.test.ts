import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { signSession } from "../../../packages/auth/src/session";
import { testDatabaseUrl } from "./test-database";

const database = "payload_preview_user";
const secretHex = "cd".repeat(32);

process.env.DATABASE_URL = testDatabaseUrl(database);
process.env.PAYLOAD_SECRET = "preview-user-test-secret-not-production";
process.env.SNICOL_AUTH_SECRET = secretHex;
process.env.VERCEL_ENV = "preview";
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.DATABASE_URL_UNPOOLED;
delete process.env.VERCEL_RELATED_PROJECTS;

function run(command: string, args: readonly string[]) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.status === 0) return result;
  const detail = `${result.stderr}${result.stdout}`;
  if (detail.includes("already exists")) return result;
  throw new Error(detail.trim() || `${command} failed`);
}

function ensureDatabase() {
  run("psql", [
    testDatabaseUrl("payload_test"),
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

test("a preview session creates the CMS user on an empty database", async () => {
  ensureDatabase();
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const { userForSession } = await import("./auth/strategy");
  const payload = await getPayload({ config });

  const token = signSession(Buffer.from(secretHex, "hex"), Date.now());
  const cookie = `snicol_session=${token}`;
  const user = await userForSession(payload, cookie);
  assert.ok(user);
  assert.equal(user.email, "spencer.nicol@gmail.com");
  assert.equal(user.sub, "spencer");
  assert.equal(user.name, "Spencer Nicol");
  assert.deepEqual(user.roles, ["admin"]);

  const again = await userForSession(payload, cookie);
  assert.equal(again && "id" in again ? again.id : undefined, user.id);
  const users = await payload.find({ collection: "users", overrideAccess: true, limit: 10 });
  assert.equal(users.docs.length, 1);
});
