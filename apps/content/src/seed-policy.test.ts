import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldSeedContent } from "./seed-policy";

test("fake demo data is seeded only on preview", () => {
  assert.equal(shouldSeedContent({ VERCEL_ENV: "preview", NODE_ENV: "production" }), true);
  assert.equal(shouldSeedContent({ VERCEL_ENV: "production", NODE_ENV: "production" }), false);
  assert.equal(shouldSeedContent({ VERCEL_ENV: "development", NODE_ENV: "development" }), false);
  assert.equal(shouldSeedContent({ NODE_ENV: "development" }), false);
  assert.equal(shouldSeedContent({ NODE_ENV: "production" }), false);
});
