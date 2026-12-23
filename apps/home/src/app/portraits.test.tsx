import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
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
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { NowView } = await import("./now/now-view");
const { fallbackNowPage } = await import("@/content/now-page");
const { default: NotFound } = await import("./not-found");

beforeEach(() => cleanup());

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("Now shows the card show and pumpkin illustrations beside the building list", () => {
  render(<NowView page={fallbackNowPage} />);

  for (const [name, src] of [
    ["Illustration of Spencer with his family at a crowded card show", "spencer_cardshow_cartoon.jpg"],
    ["Illustration of Spencer and his wife in a pumpkin patch", "spencer_pumpkin_cartoon.jpg"],
  ] as const) {
    const image = screen.getByRole("img", { name });
    assert.equal(image.getAttribute("alt"), name);
    assert.match(image.getAttribute("src") ?? "", new RegExp(src));
    assert.equal(image.getAttribute("loading"), "lazy");
    assert.equal(image.closest("a"), null);
  }
  assert.equal(screen.getByRole("heading", { level: 1 }).textContent, "Now");
});

test("the home 404 keeps the route links and shows the unimpressed gym card", () => {
  render(<NotFound />);

  const page = screen.getByRole("main");
  assert.equal(page.className, "not-found");
  assert.equal(screen.getByRole("heading", { level: 1 }).textContent, "Page not found");
  assert.equal(
    screen.getByText("This page doesn't exist. I'm as unimpressed as you are.").textContent,
    "This page doesn't exist. I'm as unimpressed as you are.",
  );
  const image = screen.getByRole("img", {
    name: "Illustration of Spencer in a gym, looking unimpressed",
  });
  assert.equal(image.getAttribute("alt"), "Illustration of Spencer in a gym, looking unimpressed");
  assert.match(image.getAttribute("src") ?? "", /spencer_gym_cartoon\.jpg/);
  assert.equal(image.closest("a"), null);
  const links = page.querySelectorAll("p a");
  assert.deepEqual(
    [...links].map((link) => [link.textContent, link.getAttribute("href")]),
    [
      ["Home", "/"],
      ["Portfolio", "/portfolio"],
      ["Blog", "/blog"],
      ["Design", "/design"],
    ],
  );
});
