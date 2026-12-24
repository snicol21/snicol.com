import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "node:test";
import { PageTraversal } from "./page-traversal";

const css = readFileSync(new URL("../styles/page-traversal.css", import.meta.url), "utf8");

test("PageTraversal renders previous, index, and next without wrapping", () => {
  const markup = renderToStaticMarkup(
    createElement(PageTraversal, {
      ariaLabel: "Post navigation",
      previous: { href: "/blog/older", title: "Older post" },
      indexHref: "/blog",
      indexLabel: "All posts",
      next: { href: "/blog/newer", title: "Newer post" },
    }),
  );
  assert.match(markup, /<nav class="page-traversal" aria-label="Post navigation">/);
  assert.match(markup, /<a class="page-traversal__previous" href="\/blog\/older">/);
  assert.match(markup, /Older post/);
  assert.match(markup, /<a class="page-traversal__index" href="\/blog">All posts<\/a>/);
  assert.match(markup, /<a class="page-traversal__next" href="\/blog\/newer">/);
  assert.match(markup, /Newer post/);
});

test("PageTraversal omits a missing previous or next slot", () => {
  const first = renderToStaticMarkup(
    createElement(PageTraversal, {
      ariaLabel: "Entry navigation",
      indexHref: "/journal",
      indexLabel: "All entries",
      next: { href: "/journal/later", title: "Later" },
    }),
  );
  assert.doesNotMatch(first, /page-traversal__previous/);
  assert.match(first, /All entries/);
  assert.match(first, /page-traversal__next/);

  const last = renderToStaticMarkup(
    createElement(PageTraversal, {
      ariaLabel: "Post navigation",
      previous: { href: "/blog/older", title: "Older" },
      indexHref: "/blog",
      indexLabel: "All posts",
    }),
  );
  assert.match(last, /page-traversal__previous/);
  assert.doesNotMatch(last, /page-traversal__next/);
});

test("PageTraversal CSS uses the spec grid, hairline, and mobile stack", () => {
  assert.match(css, /\.page-traversal\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\) auto minmax\(0,\s*1fr\)/);
  assert.match(css, /\.page-traversal\s*\{[^}]*border-top:\s*1px solid var\(--border\)/);
  assert.match(css, /\.page-traversal\s*\{[^}]*padding-block:\s*1\.5rem/);
  assert.match(css, /\.page-traversal\s*\{[^}]*margin-block-start:\s*3rem/);
  assert.match(css, /@media \(max-width: 639px\)[\s\S]*flex-direction:\s*column/);
  assert.match(css, /@media \(max-width: 639px\)[\s\S]*gap:\s*0\.75rem/);
  assert.match(css, /\.page-traversal a\s*\{[^}]*min-block-size:\s*2\.75rem/);
  assert.match(css, /@media \(max-width: 639px\)[\s\S]*min-block-size:\s*2\.75rem/);
});
