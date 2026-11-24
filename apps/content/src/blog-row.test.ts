import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("the blog index uses the shared post row and drops the old list gap", () => {
  const page = readFileSync(new URL("./app/(site)/blog/page.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("./app/(site)/globals.css", import.meta.url), "utf8");
  assert.match(page, /<PostRow/);
  assert.match(page, /headingLevel="h2"/);
  assert.match(page, /readingMinutes\(post\.content\)/);
  assert.doesNotMatch(page, /blog-entry|blog-list|blog-tags/);
  assert.doesNotMatch(css, /\.blog-list|\.blog-entry|\.blog-excerpt/);
  assert.match(css, /\.blog \.post-list\s*\{[^}]*max-width:\s*var\(--snicol-measure\)/);
});
