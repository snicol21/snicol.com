import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("the Uses page loads the CMS global and keeps the shared header", async () => {
  const page = await readFile(new URL("./page.tsx", import.meta.url), "utf8");
  assert.match(page, /loadUsesPage/);
  assert.match(page, /export const revalidate = 600/);
  assert.match(page, /SitePageHeader/);
  assert.match(page, /PageHeaderMark/);
  assert.match(page, /from "@snicol\/ui\/components\/ui\/card"/);
  assert.match(page, /routeCrumb\("\/uses", "current"\)/);
  assert.match(page, /pageIcons\("uses"\)/);
});
