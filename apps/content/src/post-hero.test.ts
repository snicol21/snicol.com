import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync(new URL("./app/(site)/blog/[slug]/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./app/(site)/globals.css", import.meta.url), "utf8");

test("the post hero shows the shared scene and ends on the divider", () => {
  assert.match(page, /<SiteBackdrop place="divider" \/>/);
  assert.match(css, /\.post-hero-layout\s*\{[^}]*grid-template-rows:\s*auto 1fr auto;/);
  assert.match(css, /\.post-hero-layout\s*\{[^}]*row-gap:\s*var\(--snicol-space-8\);/);
  assert.match(
    css,
    /min-height:\s*clamp\(28rem,\s*calc\(100svh - var\(--snicol-bar-height\)\),\s*60rem\)/,
  );
  assert.match(
    css,
    /padding-top:\s*calc\(var\(--snicol-scene-height\)\s*-\s*var\(--snicol-bar-height\)\s*\+\s*var\(--snicol-space-4\)\)/,
  );
  assert.match(css, /\.post-hero-cue\s*\{[^}]*margin-bottom:\s*var\(--snicol-space-6\);/);
  assert.match(css, /#content\s*\{[^}]*padding-top:\s*var\(--snicol-space-6\);/);
  assert.match(css, /#content:focus:not\(:focus-visible\),\s*#content\[data-pointer-jump\]:focus\s*\{[^}]*outline:\s*none;/);
  assert.match(page, /<StartReadingLink \/>/);
  assert.match(css, /\.site-shell-main:has\(\.post-hero\)\s*\{\s*padding-top:\s*0;\s*\}/);
  assert.doesNotMatch(css, /\.site-shell-main:has\(\.post-hero\)\s*\{[^}]*background:/);
  assert.doesNotMatch(css, /#[\da-f]{3,8}\b/i);
  const print = css.slice(css.indexOf("@media print"));
  assert.match(print, /\.post-hero\s*\{[^}]*min-height:\s*auto;/);
  assert.match(print, /\.post-hero-cue\s*\{[^}]*display:\s*none;/);
  assert.match(print, /\.post-hero h1,\s*\.post-hero \.blog-meta,\s*\.post-hero-summary\s*\{[^}]*color:\s*black;/);
});
