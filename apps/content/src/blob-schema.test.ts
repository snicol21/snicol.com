import assert from "node:assert/strict";
import { test } from "node:test";

import { testDatabaseUrl } from "./test-database";

process.env.DATABASE_URL ??= testDatabaseUrl("payload_test");
process.env.PAYLOAD_SECRET ??= "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET ??= "ab".repeat(32);
delete process.env.BLOB_READ_WRITE_TOKEN;

test("media keeps the blob columns when the token is unset", async () => {
  const { default: configPromise } = await import("./payload.config");
  const config = await configPromise;
  const media = config.collections?.find((collection) => collection.slug === "media");
  const names = (media?.fields ?? []).flatMap((field) => ("name" in field && typeof field.name === "string" ? [field.name] : []));
  assert.ok(names.includes("prefix"));
  assert.ok(names.includes("_objectKey"));
});
