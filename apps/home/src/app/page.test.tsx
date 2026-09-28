import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
});
const globals: Record<string, unknown> = {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  DocumentFragment: dom.window.DocumentFragment,
  Node: dom.window.Node,
  Event: dom.window.Event,
  getComputedStyle: dom.window.getComputedStyle,
  requestAnimationFrame: (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0),
  cancelAnimationFrame: (handle: number) => clearTimeout(handle),
};
const restore = new Map<string, unknown>();

for (const [key, value] of Object.entries(globals)) {
  restore.set(key, (globalThis as Record<string, unknown>)[key]);
  (globalThis as Record<string, unknown>)[key] = value;
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { default: Home } = await import("./page");

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
  dom.window.close();
});

test("Home keeps its landing content without adding page-level shell controls", () => {
  render(<Home />);

  assert.equal(screen.queryByRole("navigation"), null);
  assert.equal(screen.queryByRole("radiogroup"), null);
  assert.equal(screen.queryByRole("link", { name: "Snicol" }), null);

  assert.equal(
    screen.getByRole("heading", {
      name: "Ideas made clear, useful, and quietly memorable.",
      level: 1,
    }).textContent,
    "Ideas made clear, useful, and quietly memorable.",
  );
  assert.equal(
    screen.getByText(
      "Snicol is a small digital home for experiments, selected work, and the details that make products feel considered.",
    ).textContent,
    "Snicol is a small digital home for experiments, selected work, and the details that make products feel considered.",
  );
  assert.equal(
    screen.getByRole("link", { name: "Explore the work" }).getAttribute("href"),
    "/portfolio",
  );
  assert.equal(
    screen.getByRole("heading", { name: "A few things I care about", level: 2 }).textContent,
    "A few things I care about",
  );
  assert.deepEqual(
    Array.from(screen.getByRole("list").querySelectorAll("li"), (item) => item.textContent),
    ["Thoughtful interfaces", "Small, useful tools", "Work that stays human"],
  );
  assert.equal(screen.getByText("Based in the small moments.").textContent, "Based in the small moments.");
  assert.equal(screen.getByText("© 2026 Snicol").textContent, "© 2026 Snicol");
});
