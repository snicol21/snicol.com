import assert from "node:assert/strict";
import { test } from "node:test";
import { localBackfillUrls } from "./api-key-backfill-url";

const plain = "postgresql://payload:x@127.0.0.1:5432/payload_key_backfill";

function refused(value: string): void {
  assert.throws(() => localBackfillUrls(value), /refusing to run the backfill check against this database/);
}

test("the backfill guard accepts a plain local URL", () => {
  const urls = localBackfillUrls(plain);
  const admin = new URL(urls.admin);
  const app = new URL(urls.app);
  assert.equal(admin.hostname, "127.0.0.1");
  assert.equal(admin.pathname, "/payload_test");
  assert.equal(admin.search, "");
  assert.equal(admin.hash, "");
  assert.equal(app.hostname, "127.0.0.1");
  assert.equal(app.pathname, "/payload_key_backfill");
  assert.equal(app.search, "");
  assert.equal(app.hash, "");
  assert.equal(urls.owner, "payload");
});

test("the backfill guard refuses ?host=", () => {
  refused(`${plain}?host=127.0.0.2`);
});

test("the backfill guard refuses ?hostaddr=", () => {
  refused(`${plain}?hostaddr=127.0.0.2`);
});

test("the backfill guard refuses ?dbname=", () => {
  refused(`${plain}?dbname=other`);
});

test("the backfill guard refuses a #fragment", () => {
  refused(`${plain}#payload_test`);
});

test("the backfill guard refuses an empty query or fragment", () => {
  refused(`${plain}?`);
  refused(`${plain}?#`);
  refused(`${plain}#`);
});
