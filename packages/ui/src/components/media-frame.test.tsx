import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, beforeEach, test } from "node:test";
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
  (globalThis as Record<string, unknown>)[key] = value;
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { MediaFrame } = await import("./media-frame");

const sceneSource = readFileSync(new URL("./wasatch-scene.tsx", import.meta.url), "utf8");
const illustrationCss = readFileSync(new URL("../styles/illustration.css", import.meta.url), "utf8");
const motionCss = readFileSync(new URL("../styles/motion.css", import.meta.url), "utf8");
const themeCss = readFileSync(new URL("../styles/theme.css", import.meta.url), "utf8");
const svgMarkup = sceneSource.slice(sceneSource.indexOf("<svg"), sceneSource.indexOf("</svg>") + "</svg>".length);

after(() => {
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
  dom.window.close();
});

beforeEach(() => cleanup());

test("MediaFrame renders the Wasatch illustration and both celestial bodies", () => {
  render(<MediaFrame />);

  const scene = screen.getByRole("img", { name: "Wasatch mountains" });
  assert.equal(scene.getAttribute("data-slot"), "media-frame");
  assert.equal(scene.getAttribute("data-media"), "illustration");
  assert.equal(scene.querySelector("img"), null);

  const svg = scene.querySelector("svg");
  assert.equal(svg?.getAttribute("aria-hidden"), "true");
  assert.equal(svg?.querySelector('[data-body="sun"]')?.tagName, "g");
  assert.equal(svg?.querySelector('[data-body="moon"]')?.tagName, "g");
  assert.equal(svg?.querySelectorAll(".wasatch-star").length, 4);
  assert.ok(svg?.querySelector(".wasatch-skier"));
});

test("MediaFrame renders a photo in the same frame and omits the drawing", () => {
  const { container } = render(
    <MediaFrame media={{ kind: "photo", src: "/photos/wasatch.jpg", alt: "Wasatch from the valley" }} />,
  );

  const photo = screen.getByRole("img", { name: "Wasatch from the valley" });
  assert.equal(photo.getAttribute("src"), "/photos/wasatch.jpg");
  assert.equal(photo.getAttribute("width"), "640");
  assert.equal(photo.getAttribute("height"), "400");

  const frame = photo.closest("[data-slot='media-frame']");
  assert.ok(frame);
  assert.equal(frame?.getAttribute("data-media"), "photo");
  assert.ok(frame?.classList.contains("media-frame"));
  assert.equal(frame?.classList.contains("wasatch-scene"), false);
  assert.equal(container.querySelector("svg"), null);
  assert.equal(screen.queryByRole("img", { name: "Wasatch mountains" }), null);
});

test("the drawing stays under 8 KB and uses theme variables only", () => {
  assert.ok(Buffer.byteLength(svgMarkup) < 8192, `svg is ${Buffer.byteLength(svgMarkup)} bytes`);
  assert.doesNotMatch(svgMarkup, /#[\da-f]{3,8}/i);
  assert.doesNotMatch(illustrationCss, /#[\da-f]{3,8}/i);
  assert.match(illustrationCss, /var\(--brand\)/);
  assert.match(illustrationCss, /var\(--brand-sun\)/);
  assert.match(illustrationCss, /var\(--brand-deep\)/);
  assert.match(illustrationCss, /var\(--foreground\)/);
  assert.match(illustrationCss, /var\(--background\)/);
  assert.match(illustrationCss, /aspect-ratio:\s*8\s*\/\s*5/);
  assert.match(illustrationCss, /border-radius:\s*var\(--snicol-radius-lg\)/);
  assert.match(themeCss, /@import\s+"\.\/illustration\.css";/);
  assert.doesNotMatch(illustrationCss, /prefers-reduced-motion/);
});

test("reduced motion keeps the celestial swap instant and the skier hidden", () => {
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.wasatch-celestial\[data-body="sun"\]/);
  assert.match(reduced, /\.wasatch-celestial\[data-body="moon"\]/);
  assert.match(reduced, /html\[data-theme="dark"\] \.wasatch-celestial\[data-body="sun"\]/);
  assert.match(reduced, /html\[data-theme="dark"\] \.wasatch-celestial\[data-body="moon"\]/);
  assert.match(reduced, /transform:\s*none;/);
  assert.match(reduced, /transition:\s*none;/);
  assert.match(reduced, /animation:\s*none;/);
  assert.match(
    reduced,
    /\.wasatch-scene:hover \.wasatch-skier,\s*\.wasatch-scene:focus-visible \.wasatch-skier,\s*\.wasatch-scene:focus-within \.wasatch-skier\s*\{[^}]*opacity:\s*0;/,
  );

  assert.match(motionCss, /html\[data-theme="dark"\] \.wasatch-celestial\[data-body="moon"\]\s*\{[^}]*opacity:\s*1;/);
  assert.match(motionCss, /@media \(prefers-color-scheme: dark\)/);
  assert.match(
    motionCss,
    /\.wasatch-scene:hover \.wasatch-skier,\s*\.wasatch-scene:focus-visible \.wasatch-skier,\s*\.wasatch-scene:focus-within \.wasatch-skier\s*\{[^}]*opacity:\s*1;/,
  );
});
