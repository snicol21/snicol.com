import assert from "node:assert/strict";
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
const { NotFound } = await import("./not-found");

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("NotFound shows the heading and one line of links to Home, Portfolio, Blog, and Design", () => {
  render(<NotFound />);

  const page = screen.getByRole("main");
  assert.equal(page.className, "not-found");
  assert.equal(screen.getByRole("heading", { level: 1 }).textContent, "Page not found");
  const line = page.querySelector("p");
  assert.ok(line);
  assert.deepEqual(
    [...line.querySelectorAll("a")].map((link) => [link.textContent, link.getAttribute("href")]),
    [
      ["Home", "/"],
      ["Portfolio", "/portfolio"],
      ["Blog", "/blog"],
      ["Design", "/design"],
    ],
  );
  assert.equal(line.textContent, "HomePortfolioBlogDesign");
  assert.equal(screen.queryByRole("link", { name: "Back to home" }), null);
  assert.equal(page.querySelector("[data-slot='button']"), null);
});
