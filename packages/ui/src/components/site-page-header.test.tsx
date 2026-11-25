import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "node:test";
import { SitePageHeader } from "./site-page-header";

test("a top-level header is one h1 under the pink label", () => {
  const markup = renderToStaticMarkup(
    createElement(SitePageHeader, {
      label: "Blog",
      title: "Blog",
    }),
  );
  assert.match(markup, /data-snicol-page-header=""/);
  assert.match(markup, /data-first-line="label"/);
  assert.match(markup, /data-scene="here"/);
  assert.match(markup, /<p class="section-label">Blog<\/p>/);
  assert.equal(markup.match(/<h1/g)?.length, 1);
  assert.match(markup, /<h1>Blog<\/h1>/);
  assert.doesNotMatch(markup, /<nav/);
});

test("a depth-2 header puts the breadcrumb in the label slot and keeps one h1", () => {
  const markup = renderToStaticMarkup(
    createElement(SitePageHeader, {
      breadcrumb: [
        { href: "/portfolio", label: "Portfolio" },
        { label: "This site" },
      ],
      title: "This site",
    }),
  );
  assert.match(markup, /data-first-line="breadcrumb"/);
  assert.match(markup, /<nav aria-label="Breadcrumb">/);
  assert.match(markup, /<ol class="snicol-page-header__crumbs">/);
  assert.match(markup, /<a href="\/portfolio">Portfolio<\/a>/);
  assert.match(markup, /<span aria-current="page">This site<\/span>/);
  assert.equal(markup.match(/<h1/g)?.length, 1);
  assert.doesNotMatch(markup, /section-label/);
});

test("a post header is the breadcrumb only, because the hero already has the h1", () => {
  const markup = renderToStaticMarkup(
    createElement(SitePageHeader, {
      breadcrumb: [
        { href: "/blog", label: "Blog" },
        { label: "Big O Notation" },
      ],
      scene: "parent",
    }),
  );
  assert.match(markup, /data-scene="parent"/);
  assert.doesNotMatch(markup, /<h1/);
  assert.match(markup, /data-parent="true"/);
});
