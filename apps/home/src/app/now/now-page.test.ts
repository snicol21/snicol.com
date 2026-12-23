import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("the Now page loads the CMS global and keeps the existing layout", async () => {
  const page = await readFile(new URL("./page.tsx", import.meta.url), "utf8");
  const view = await readFile(new URL("./now-view.tsx", import.meta.url), "utf8");
  assert.match(page, /loadNowPage/);
  assert.match(page, /export const revalidate = 600/);
  assert.match(view, /SitePageHeader/);
  assert.match(view, /FramedPhoto/);
  assert.match(view, /now-category/);
  assert.match(view, /routeCrumb\("\/now", "current"\)/);
});
