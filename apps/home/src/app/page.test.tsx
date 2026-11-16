import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { default: Home } = await import("./page");

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("the home layout reads the session on each request", () => {
  const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /export const dynamic = "force-dynamic"/);
  assert.match(layout, /readCurrentSession/);
  assert.match(layout, /signedIn=\{signedIn\}/);
});

test("Home keeps its landing content without adding page-level shell controls", () => {
  render(<Home />);

  assert.equal(screen.queryByRole("navigation"), null);
  assert.equal(screen.queryByRole("radiogroup"), null);
  assert.equal(screen.queryByRole("link", { name: "Snicol" }), null);
  assert.equal(screen.getByText("Spencer Nicol").className, "section-label");
  const aside = screen.getByText("From Salt Lake City.");
  assert.equal(aside.tagName, "ASIDE");
  assert.equal(aside.className, "font-hand home-aside");

  assert.equal(
    screen.getByRole("heading", {
      name: "Software engineer with an eye for design and a passion for automation.",
      level: 1,
    }).textContent,
    "Software engineer with an eye for design and a passion for automation.",
  );
  assert.equal(
    screen.getByText(
      "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should.",
    ).textContent,
    "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should.",
  );
  assert.equal(
    screen.getByRole("link", { name: "See my work" }).getAttribute("href"),
    "/portfolio",
  );
  assert.equal(
    screen.getByRole("heading", { name: "What I care about", level: 2 }).textContent,
    "What I care about",
  );
  assert.deepEqual(
    Array.from(screen.getByRole("list").querySelectorAll("li"), (item) => item.textContent),
    [
      "Turning messy data into something useful",
      "Automating the busywork",
      "Software that helps patients own their health data",
    ],
  );
  assert.equal(screen.getByText("Salt Lake City, Utah").textContent, "Salt Lake City, Utah");
  const aboutLink = screen.getByRole("link", { name: "About" });
  assert.equal(aboutLink.getAttribute("href"), "/about");
  assert.match(aboutLink.className, /snicol-link/);
  assert.match(aboutLink.className, /underline/);
  const nowLink = screen.getByRole("link", { name: "What I'm building" });
  assert.equal(nowLink.getAttribute("href"), "/now");
  assert.match(nowLink.className, /snicol-link/);
  assert.match(nowLink.className, /underline/);
  assert.equal(screen.getByText("© 2026 Spencer Nicol").textContent, "© 2026 Spencer Nicol");

  const cta = screen.getByRole("link", { name: "See my work" });
  const scene = screen.getByRole("img", { name: "Wasatch mountains" });
  assert.equal(scene.getAttribute("data-media"), "illustration");
  assert.ok(
    (cta.compareDocumentPosition(scene) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    "the hero drawing follows the heading, introduction, and call to action",
  );
});
