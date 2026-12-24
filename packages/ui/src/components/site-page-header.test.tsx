import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "node:test";
import { crumbTrail, routeCrumb } from "../site-routes";
import { SitePageHeader } from "./site-page-header";

const headerCss = readFileSync(new URL("../styles/site-page-header.css", import.meta.url), "utf8");

test("a top-level header is one h1 under the pink label", () => {
  const markup = renderToStaticMarkup(
    createElement(SitePageHeader, {
      label: "Spencer Nicol",
      title: "Home",
    }),
  );
  assert.match(markup, /data-snicol-page-header=""/);
  assert.match(markup, /data-first-line="label"/);
  assert.match(markup, /data-scene="here"/);
  assert.match(markup, /<p class="section-label">Spencer Nicol<\/p>/);
  assert.equal(markup.match(/<h1/g)?.length, 1);
  assert.match(markup, /<h1>Home<\/h1>/);
  assert.doesNotMatch(markup, /<nav/);
});

test("an index header keeps the pink label under the trail", () => {
  const markup = renderToStaticMarkup(
    createElement(SitePageHeader, {
      breadcrumb: crumbTrail(routeCrumb("/blog", "current")),
      label: "Writing",
      leading: createElement("img", { alt: "" }),
      title: "Blog",
    }),
  );
  assert.match(markup, /data-first-line="breadcrumb"/);
  assert.match(markup, /snicol-page-header__trail/);
  assert.match(markup, /snicol-page-header__label-row/);
  const trailAt = markup.indexOf("snicol-page-header__trail");
  const labelAt = markup.indexOf("section-label");
  const titleAt = markup.indexOf("<h1");
  assert.ok(trailAt < labelAt && labelAt < titleAt);
  assert.match(markup, /<p class="section-label">Writing<\/p>/);
  assert.match(markup, /snicol-page-header__label-row"><p class="section-label">Writing<\/p><span class="snicol-page-header__leading">/);
  assert.doesNotMatch(markup, /snicol-page-header__title-main"><div class="snicol-page-header__leading">/);
});

test("a depth-2 header puts Home on the trail and keeps one h1", () => {
  const markup = renderToStaticMarkup(
    createElement(SitePageHeader, {
      breadcrumb: crumbTrail({ label: "This site" }, [routeCrumb("/portfolio", "ancestor")]),
      leading: createElement("img", { alt: "" }),
      title: "This site",
    }),
  );
  assert.match(markup, /data-first-line="breadcrumb"/);
  assert.match(markup, /<nav aria-label="Breadcrumb">/);
  assert.match(markup, /<ol class="snicol-page-header__crumbs">/);
  assert.match(markup, /<a href="\/">Home<\/a>/);
  assert.match(markup, /<a href="\/portfolio">Portfolio<\/a>/);
  assert.match(markup, /<span aria-current="page">This site<\/span>/);
  assert.match(markup, /<a class="snicol-page-header__mobile-back" href="\/portfolio">‹ Portfolio<\/a>/);
  assert.match(markup, /snicol-page-header__ellipsis/);
  assert.equal(markup.match(/aria-current="page"/g)?.length, 1);
  assert.equal(markup.match(/<h1/g)?.length, 1);
  assert.match(markup, /<h1>This <span class="snicol-page-header__title-end">site<span class="snicol-page-header__leading">/);
  assert.doesNotMatch(markup, /section-label|snicol-page-header__chevron|data-parent/);
});

test("a post header is the breadcrumb only, because the hero already has the h1", () => {
  const markup = renderToStaticMarkup(
    createElement(SitePageHeader, {
      breadcrumb: crumbTrail({ label: "Big O Notation" }, [routeCrumb("/blog", "ancestor")]),
      scene: "parent",
    }),
  );
  assert.match(markup, /data-scene="parent"/);
  assert.doesNotMatch(markup, /<h1/);
  assert.match(markup, /<a href="\/">Home<\/a>/);
  assert.match(markup, /<a class="snicol-page-header__mobile-back" href="\/blog">‹ Blog<\/a>/);
  assert.match(markup, /<span aria-current="page">Big O Notation<\/span>/);
});

test("an index trail is Home and the current route, with no collapsed ellipsis", () => {
  const markup = renderToStaticMarkup(
    createElement(SitePageHeader, {
      breadcrumb: crumbTrail(routeCrumb("/cli", "current")),
      title: "CLI",
    }),
  );
  assert.doesNotMatch(markup, /snicol-page-header__ellipsis/);
  assert.match(markup, /<a href="\/">Home<\/a>/);
  assert.match(markup, /<a class="snicol-page-header__mobile-back" href="\/">‹ Home<\/a>/);
  assert.match(markup, /<span aria-current="page">CLI<\/span>/);
  assert.doesNotMatch(markup, /<a[^>]*>CLI<\/a>/);
});

test("the trail keeps its line, gives links a 44px hit area, and uses a parent link below 640px", () => {
  assert.match(headerCss, /\.snicol-page-header__title-row\s*\{[^}]*margin-top:\s*var\(--snicol-space-8\)/);
  assert.match(
    headerCss,
    /\.snicol-page-header__line\s*\{[^}]*height:\s*calc\(var\(--snicol-text-sm\) \* var\(--snicol-line-height-normal\)\)/,
  );
  const linkRule = headerCss.slice(
    headerCss.indexOf(".snicol-page-header__crumbs a {"),
    headerCss.indexOf(".snicol-page-header__crumbs a::after"),
  );
  assert.doesNotMatch(linkRule, /min-width|justify-content/);
  assert.match(headerCss, /\.snicol-page-header__crumbs a::after\s*\{[^}]*height:\s*2\.75rem/);
  assert.match(headerCss, /\.snicol-page-header__crumbs a::after\s*\{[^}]*width:\s*max\(100%,\s*2\.75rem\)/);
  assert.match(headerCss, /content:\s*"\/";\s*content:\s*"\/"\s*\/\s*"";/);
  assert.match(headerCss, /@media \(max-width: 639px\)[\s\S]*\.snicol-page-header__crumbs\s*\{[^}]*display:\s*none/);
  assert.match(headerCss, /@media \(max-width: 639px\)[\s\S]*\.snicol-page-header__mobile-back\s*\{[^}]*min-block-size:\s*2\.75rem/);
  assert.match(headerCss, /\.snicol-page-header__crumbs\s*\{[^}]*flex-wrap:\s*nowrap/);
  assert.match(headerCss, /\.snicol-page-header__line\s*\{[^}]*flex-wrap:\s*nowrap/);
  assert.doesNotMatch(headerCss, /snicol-page-header__chevron/);
});

function specificity(selector: string): readonly [number, number, number] {
  const ids = selector.match(/#[\w-]+/g)?.length ?? 0;
  const mid = selector.match(/\.[\w-]+|\[[^\]]+\]|:(?![:\w-]*\()[\w-]+/g)?.length ?? 0;
  const stripped = selector.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|::[\w-]+|:[\w-]+/g, " ");
  const elements = stripped.split(/[\s>+~]+/).filter((part) => /^[a-z]/i.test(part)).length;
  return [ids, mid, elements];
}

test("a pending crumb beats the resting crumb link", () => {
  const resting = ".snicol-page-header__crumbs a";
  const pending = ".snicol-page-header__crumbs a[data-pending]";
  assert.match(headerCss, new RegExp(pending.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  const [restA, restB, restC] = specificity(resting);
  const [pendA, pendB, pendC] = specificity(pending);
  const wins = pendA > restA || (pendA === restA && pendB > restB) || (pendA === restA && pendB === restB && pendC >= restC);
  assert.equal(wins, true, `${pending} ${pendA},${pendB},${pendC} vs ${resting} ${restA},${restB},${restC}`);
  const rule = headerCss.slice(headerCss.indexOf(`${pending} {`), headerCss.indexOf("}", headerCss.indexOf(`${pending} {`)));
  assert.match(rule, /color:\s*var\(--snicol-brand-copper\)/);
  assert.match(rule, /text-decoration-thickness:\s*2px/);
  assert.match(headerCss, /\.snicol-page-header__crumbs a::after\s*\{[^}]*height:\s*2\.75rem/);
  assert.match(headerCss, /\.snicol-page-header__crumbs a::after\s*\{[^}]*width:\s*max\(100%,\s*2\.75rem\)/);
});
