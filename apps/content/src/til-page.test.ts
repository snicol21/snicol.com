import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("the TIL page keeps the shared header, empty state, and published query", async () => {
  const page = await readFile(new URL("./app/(site)/til/page.tsx", import.meta.url), "utf8");
  assert.match(page, /export const revalidate = 3600/);
  assert.match(page, /title: "Today I Learned"/);
  assert.match(page, /siteTitle\("Today I Learned"\)/);
  assert.match(page, /title="Today I Learned"/);
  assert.doesNotMatch(page, /title: "TIL"/);
  assert.doesNotMatch(page, /title="TIL"/);
  assert.match(page, /pageIcons\("til"\)/);
  assert.match(page, /routeCrumb\("\/til", "current"\)/);
  assert.match(page, /publishedTil\(\)/);
  assert.match(page, /No notes yet\./);
  assert.match(page, /className="til-card"/);
  assert.match(page, /id=\{note.slug\}/);
  assert.doesNotMatch(page, /force-dynamic/);
});
