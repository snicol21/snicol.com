import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/about",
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
const { default: AboutPage } = await import("./about/page");

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
  dom.window.close();
});

test("About uses the shared page frame and only marks missing personal content", () => {
  const { container } = render(<AboutPage />);

  assert.equal(screen.queryByRole("navigation"), null);
  assert.equal(screen.queryByRole("radiogroup"), null);
  assert.equal(screen.queryByRole("link", { name: "Snicol" }), null);
  assert.equal(screen.getByText("About").className, "section-label");
  assert.equal(
    screen.getByRole("heading", { name: "Spencer Nicol", level: 1 }).textContent,
    "Spencer Nicol",
  );
  assert.equal(screen.getByText("From Salt Lake City.").className, "font-hand home-aside");

  assert.deepEqual(
    screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    [
      "Principal Platform Engineer",
      "This site",
      "What I care about",
      "Education",
      "Volunteering",
      "Contact",
    ],
  );

  assert.equal(
    screen.getByRole("link", { name: "See my resume" }).getAttribute("href"),
    "/resume",
  );
  assert.equal(
    screen.getByRole("link", { name: "What I'm building" }).getAttribute("href"),
    "/now",
  );
  assert.equal(screen.getByRole("link", { name: "See my work" }).getAttribute("href"), "/work");
  assert.equal(
    screen.getByRole("link", { name: "See the design system" }).getAttribute("href"),
    "/design",
  );
  assert.equal(
    screen.getByRole("link", { name: "spencer.nicol@gmail.com" }).getAttribute("href"),
    "mailto:spencer.nicol@gmail.com",
  );
  assert.equal(
    screen.getByRole("link", { name: "linkedin.com/in/snicol21" }).getAttribute("href"),
    "https://www.linkedin.com/in/snicol21",
  );
  assert.equal(
    screen.getByRole("link", { name: "github.com/snicol21" }).getAttribute("href"),
    "https://github.com/snicol21",
  );

  const placeholders = container.querySelectorAll("[data-todo='spencer']");
  assert.deepEqual(
    [...placeholders].map((node) => node.getAttribute("data-placeholder")),
    ["intro", "photo", "contact"],
  );
  for (const placeholder of placeholders) {
    assert.match(placeholder.textContent ?? "", /TODO\(spencer\)/);
  }
});
