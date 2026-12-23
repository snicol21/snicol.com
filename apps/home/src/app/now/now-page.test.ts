import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("the Now page loads the CMS global and keeps the existing layout", async () => {
  const page = await readFile(new URL("./page.tsx", import.meta.url), "utf8");
  assert.match(page, /loadNowPage/);
  assert.match(page, /export const revalidate = 600/);
  assert.match(page, /SitePageHeader/);
  assert.match(page, /FramedPhoto/);
  assert.match(page, /now-category/);
  assert.match(page, /routeCrumb\("\/now", "current"\)/);
});
