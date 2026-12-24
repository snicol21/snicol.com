import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";
import type { PageBlock } from "@snicol/content/pages";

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
  requestAnimationFrame: (callback: FrameRequestCallback) => setTimeout(() => callback(Date.now()), 0),
  cancelAnimationFrame: (handle: number) => clearTimeout(handle),
};
const restore = new Map<string, unknown>();

for (const [key, value] of Object.entries(globals)) {
  restore.set(key, (globalThis as Record<string, unknown>)[key]);
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { PageBlocks } = await import("./page-blocks");

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
  dom.window.close();
});

test("block renderer handles text, image, and CTA blocks with optional fields omitted", () => {
  const blocks: PageBlock[] = [
    {
      kind: "text",
      heading: "Education",
      aside: null,
      subtitle: null,
      meta: null,
      paragraphs: ["Full-Stack Web Development, DevMountain, 2017"],
      bullets: [],
      entries: [],
    },
    {
      kind: "image",
      images: [
        {
          portrait: "fishing",
          media: null,
          alt: null,
          caption: null,
          framed: false,
        },
      ],
    },
    {
      kind: "cta",
      heading: null,
      body: null,
      links: [{ label: "See my resume", href: "/resume", external: false }],
    },
    {
      kind: "text",
      heading: null,
      aside: null,
      subtitle: null,
      meta: null,
      paragraphs: [],
      bullets: [],
      entries: [],
    },
    {
      kind: "cta",
      heading: "Next",
      body: "Read more.",
      links: [{ label: "See my work", href: "/portfolio", external: false }],
    },
  ];
  const { container } = render(<PageBlocks blocks={blocks} />);
  assert.equal(screen.getByRole("heading", { name: "Education", level: 2 }).textContent, "Education");
  assert.equal(screen.getByText("Full-Stack Web Development, DevMountain, 2017").textContent, "Full-Stack Web Development, DevMountain, 2017");
  assert.equal(
    screen.getByRole("img", { name: "Illustration of Spencer and his son laughing over a fish on a dock" }).getAttribute("alt"),
    "Illustration of Spencer and his son laughing over a fish on a dock",
  );
  assert.equal(screen.getByRole("link", { name: "See my resume" }).getAttribute("href"), "/resume");
  assert.equal(screen.getByRole("heading", { name: "Next", level: 2 }).textContent, "Next");
  assert.equal(screen.getByText("Read more.").textContent, "Read more.");
  assert.equal(container.querySelectorAll(".now-card").length, 2);
  assert.equal(container.querySelectorAll("[data-slot='card']").length, 3);
  cleanup();
});

test("an empty block list renders nothing", () => {
  const { container } = render(<PageBlocks blocks={[]} />);
  assert.equal(container.textContent, "");
  cleanup();
});
