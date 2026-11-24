import assert from "node:assert/strict";
import { test } from "node:test";
import { databaseSettings } from "./db";

test("migrate uses the unpooled URL and the app keeps the pooled URL", () => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: "postgresql://pooled.example/payload",
    DATABASE_URL_UNPOOLED: "postgresql://direct.example/payload",
  };
  assert.deepEqual(databaseSettings(env, ["node", "payload", "migrate"]), {
    connectionString: "postgresql://direct.example/payload",
    push: false,
  });
  assert.equal(databaseSettings(env, ["node", "next", "start"]).connectionString, "postgresql://pooled.example/payload");
  const pooledOnly: NodeJS.ProcessEnv = { ...process.env, DATABASE_URL: "postgresql://pooled.example/payload" };
  delete pooledOnly.DATABASE_URL_UNPOOLED;
  assert.equal(
    databaseSettings(pooledOnly, ["node", "payload", "migrate"]).connectionString,
    "postgresql://pooled.example/payload",
  );
  const missing: NodeJS.ProcessEnv = { ...process.env };
  delete missing.DATABASE_URL;
  delete missing.DATABASE_URL_UNPOOLED;
  assert.throws(() => databaseSettings(missing, ["node", "next", "start"]), /DATABASE_URL is required/);
});
