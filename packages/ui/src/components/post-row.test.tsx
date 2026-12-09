import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
const globals: Record<string, unknown> = {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  DocumentFragment: dom.window.DocumentFragment,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle,
  requestAnimationFrame: (callback: FrameRequestCallback) => setTimeout(() => callback(Date.now()), 0),
  cancelAnimationFrame: (handle: number) => clearTimeout(handle),
};
const restore = new Map<string, unknown>();
for (const [key, value] of Object.entries(globals)) {
  restore.set(key, (globalThis as Record<string, unknown>)[key]);
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { PostRow } = await import("./post-row");

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

const excerpt = "A short note about the cost of nested loops.";

test("a post row is one link named with the title and Read post", () => {
  render(
    <ul className="post-list">
      <li>
        <PostRow
          date="2023-03-29T00:00:00.000Z"
          excerpt={excerpt}
          headingLevel="h2"
          readingMinutes={9}
          slug="big-o-notation"
          title="Big O Notation"
        />
      </li>
    </ul>,
  );

  const link = screen.getByRole("link", { name: "Big O Notation Read post" });
  assert.equal(link.tagName, "A");
  assert.equal(link.getAttribute("href"), "/blog/big-o-notation");
  assert.equal(link.querySelectorAll("a").length, 0);
  assert.equal(link.closest("li")?.querySelectorAll("a").length, 1);
  const title = link.querySelector(".post-title");
  const cue = link.querySelector("#post-row-cue-big-o-notation");
  const summary = link.querySelector(".post-row-excerpt");
  assert.equal(title?.tagName, "H2");
  assert.equal(title?.id, "post-row-title-big-o-notation");
  assert.equal(title?.classList.contains("post-title"), true);
  assert.match(title?.getAttribute("style") ?? "", /view-transition-name:\s*post-title-big-o-notation/);
  assert.equal(link.getAttribute("aria-labelledby"), "post-row-title-big-o-notation post-row-cue-big-o-notation");
  assert.equal(cue?.textContent, "Read post");
  assert.equal(link.getAttribute("aria-describedby"), summary?.id);
  assert.equal(summary?.textContent, excerpt);
  assert.equal(link.querySelector(".post-row-meta")?.textContent, "Mar 29, 2023 · 9 min read");
  assert.equal(link.querySelector("time")?.getAttribute("datetime"), "2023-03-29T00:00:00.000Z");
  const icons = link.querySelectorAll("svg");
  assert.equal(icons.length, 3);
  for (const icon of icons) {
    assert.equal(icon.getAttribute("aria-hidden"), "true");
    assert.match(icon.getAttribute("stroke") ?? icon.innerHTML, /currentColor/);
  }
  assert.equal(link.textContent?.includes("Category"), false);
  assert.equal(link.querySelector(".blog-tags"), null);
});

test("a note row keeps the post row and points at its own path", () => {
  render(
    <PostRow
      cue="Read note"
      date="2026-02-02T00:00:00.000Z"
      excerpt="Kept off the public site."
      headingLevel="h2"
      href="/notes/field-note"
      slug="field-note"
      title="Field note"
    />,
  );
  const link = screen.getByRole("link", { name: "Field note Read note" });
  assert.equal(link.getAttribute("href"), "/notes/field-note");
  assert.equal(link.querySelector("#post-row-cue-field-note")?.textContent, "Read note");
});

test("an empty excerpt is omitted and the home row uses an h3", () => {
  render(
    <PostRow
      date="2025-11-24T00:00:00.000Z"
      excerpt="   "
      headingLevel="h3"
      slug="empty-excerpt"
      title="No summary"
    />,
  );
  const link = screen.getByRole("link", { name: "No summary Read post" });
  assert.equal(link.querySelector(".post-title")?.tagName, "H3");
  assert.equal(link.querySelector(".post-row-excerpt"), null);
  assert.equal(link.getAttribute("aria-describedby"), null);
  assert.equal(link.querySelector(".post-row-reading"), null);
  assert.equal(link.querySelector(".post-row-meta")?.textContent, "Nov 24, 2025");
});

test("a two-sentence excerpt renders the first sentence only", () => {
  const first = "The first sentence stays whole.";
  const second = `The second sentence ${"is dropped ".repeat(12)}from the row.`;
  render(
    <PostRow
      date="2023-03-29T00:00:00.000Z"
      excerpt={`${first} ${second}`}
      headingLevel="h2"
      slug="two-sentences"
      title="Two sentences"
    />,
  );
  const link = screen.getByRole("link", { name: "Two sentences Read post" });
  assert.equal(link.querySelector(".post-row-excerpt")?.textContent, first);
  assert.equal(link.getAttribute("aria-describedby"), "post-row-excerpt-two-sentences");
});

test("the shared row stylesheet clamps, trails, and adds no tokens", () => {
  const css = readFileSync(new URL("../styles/post-row.css", import.meta.url), "utf8");
  const motion = readFileSync(new URL("../styles/motion.css", import.meta.url), "utf8");
  const tokens = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");
  const reduced = motion.slice(motion.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(css, /\.post-list > li \+ li\s*\{[^}]*border-top:\s*1px solid var\(--border\)/);
  assert.doesNotMatch(css, /gap:\s*var\(--snicol-space-8\)/);
  assert.match(css, /grid-template-columns:\s*8rem minmax\(0,\s*1fr\)/);
  assert.match(css, /column-gap:\s*var\(--snicol-space-6\)/);
  assert.match(css, /\.post-row \.post-title\s*\{[^}]*font-size:\s*var\(--snicol-text-lg\)/);
  assert.match(css, /\.post-row \.post-title\s*\{[^}]*font-size:\s*var\(--snicol-text-xl\)/);
  assert.match(css, /-webkit-box-orient:\s*vertical/);
  assert.match(css, /-webkit-line-clamp:\s*5/);
  assert.match(css, /line-clamp:\s*5/);
  assert.match(css, /-webkit-line-clamp:\s*3/);
  assert.match(css, /line-clamp:\s*3/);
  assert.match(css, /padding-block:\s*var\(--snicol-space-4\)/);
  assert.match(css, /padding-block:\s*var\(--snicol-space-6\)/);
  assert.match(css, /color:\s*var\(--snicol-brand-copper\)/);
  assert.match(css, /outline:\s*2px solid var\(--ring\)/);
  assert.match(css, /outline-offset:\s*4px/);
  assert.match(css, /border-radius:\s*var\(--snicol-radius-md\)/);
  assert.match(css, /transform:\s*translateX\(var\(--snicol-space-1\)\)/);
  assert.match(css, /\.post-row-chevron:nth-child\(2\)\s*\{[^}]*left:\s*1em/);
  assert.match(css, /\.post-row-chevron:nth-child\(3\)\s*\{[^}]*left:\s*1\.45em/);
  assert.match(css, /\.post-row-trail\s*\{[^}]*width:\s*2\.5em/);
  assert.match(css, /transition-duration:\s*var\(--snicol-duration-color-enter\)/);
  assert.match(css, /transition-delay:\s*50ms/);
  assert.match(css, /transition-delay:\s*100ms/);
  assert.match(reduced, /transition-duration:\s*var\(--snicol-motion-duration-fast\)/);
  assert.match(reduced, /\.post-row-chevron\s*\{[^}]*display:\s*none/);
  assert.match(reduced, /\.post-row-arrow\s*\{[^}]*transform:\s*none/);
  assert.doesNotMatch(css, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(css, /--[a-z0-9-]+:/);
  assert.equal(tokens.includes("post-row"), false);
});
