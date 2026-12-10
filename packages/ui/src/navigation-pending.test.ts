import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/blog" });
const restore = new Map<string, unknown>();
for (const [key, value] of [
  ["window", dom.window],
  ["document", dom.window.document],
  ["HTMLElement", dom.window.HTMLElement],
  ["Element", dom.window.Element],
  ["Node", dom.window.Node],
  ["HTMLAnchorElement", dom.window.HTMLAnchorElement],
  ["MouseEvent", dom.window.MouseEvent],
  ["Event", dom.window.Event],
] as const) {
  restore.set(key, (globalThis as Record<string, unknown>)[key]);
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { pendingActivation, pendingLabel, pendingTarget, prerenderBlocksCue } = await import("./navigation-pending");

after(() => {
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

const here = { origin: "http://localhost", pathname: "/blog", search: "" };

function anchor(html: string): HTMLAnchorElement {
  document.body.innerHTML = html;
  const node = document.querySelector("a");
  assert.ok(node instanceof HTMLAnchorElement);
  return node;
}

function click(target: EventTarget, init: MouseEventInit = {}): MouseEvent {
  const event = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  target.dispatchEvent(event);
  return event;
}

test("pendingTarget keeps an ordinary same-origin link and drops every ignored click", () => {
  const link = anchor('<a href="/portfolio"><span>Portfolio</span></a>');
  const span = link.querySelector("span");
  assert.ok(span instanceof HTMLElement);
  assert.equal(pendingTarget(click(span), here), link);

  assert.equal(pendingTarget(click(link, { button: 1 }), here), undefined);
  assert.equal(pendingTarget(click(link, { metaKey: true }), here), undefined);
  assert.equal(pendingTarget(click(link, { ctrlKey: true }), here), undefined);
  assert.equal(pendingTarget(click(link, { shiftKey: true }), here), undefined);
  assert.equal(pendingTarget(click(link, { altKey: true }), here), undefined);

  assert.equal(pendingTarget(click(anchor('<a href="/portfolio" target="_blank">Away</a>')), here), undefined);
  document.body.innerHTML = '<a href="/portfolio" target="_self">Stay</a>';
  const self = document.querySelector("a");
  assert.ok(self instanceof HTMLAnchorElement);
  assert.equal(pendingTarget(click(self), here), self);

  assert.equal(pendingTarget(click(anchor('<a href="/file.pdf" download>File</a>')), here), undefined);
  assert.equal(pendingTarget(click(anchor('<a href="/portfolio" data-no-pending>Quiet</a>')), here), undefined);
  assert.equal(pendingTarget(click(anchor('<a href="mailto:spencer.nicol@gmail.com">Mail</a>')), here), undefined);
  assert.equal(pendingTarget(click(anchor('<a href="tel:+15551212">Phone</a>')), here), undefined);
  assert.equal(pendingTarget(click(anchor('<a href="#main-content">Skip</a>')), here), undefined);
  assert.equal(pendingTarget(click(anchor('<a href="/blog">Blog</a>')), here), undefined);
  assert.equal(pendingTarget(click(anchor('<a href="/blog?same=1">Blog</a>')), { ...here, search: "?same=1" }), undefined);

  const query = anchor('<a href="/blog?next=1">Next</a>');
  assert.equal(pendingTarget(click(query), here), query);
  const external = anchor('<a href="https://github.com/snicol21">GitHub</a>');
  assert.equal(pendingTarget(click(external), here), external);
  assert.equal(pendingTarget(click(document.body), here), undefined);
});

test("prerenderBlocksCue follows document.prerendering", () => {
  assert.equal(prerenderBlocksCue({ prerendering: true }), true);
  assert.equal(prerenderBlocksCue({ prerendering: false }), false);
  assert.equal(prerenderBlocksCue({}), false);
});

test("pendingActivation treats a prevented different path as a client navigation", () => {
  const link = anchor('<a href="/portfolio">Portfolio</a>');
  assert.equal(pendingActivation(false, link, here), "load");
  assert.equal(pendingActivation(true, link, here), "client");
  const same = anchor('<a href="/blog?next=1">Blog</a>');
  assert.equal(pendingActivation(true, same, here), "ignore");
  const external = anchor('<a href="https://github.com/snicol21">GitHub</a>');
  assert.equal(pendingActivation(true, external, here), "ignore");
  assert.equal(pendingActivation(false, external, here), "load");
});

test("pendingLabel prefers a known route, then the labelled name, then short text", () => {
  assert.equal(pendingLabel(anchor('<a href="/portfolio" aria-label="Ignore me">Portfolio</a>')), "Portfolio");
  assert.equal(pendingLabel(anchor('<a href="/">Home</a>')), "Home");
  assert.equal(pendingLabel(anchor('<a href="/notes">Notes</a>')), "Notes");
  assert.equal(pendingLabel(anchor('<a href="/login">Sign in</a>')), "Sign in");

  const labelled = anchor(
    '<a href="/blog/rhythm" aria-labelledby="title cue"><span id="title">How rhythm holds</span><span id="cue">Read post</span></a>',
  );
  assert.equal(pendingLabel(labelled), "How rhythm holds");

  assert.equal(pendingLabel(anchor('<a href="/blog/rhythm" aria-label="Field note">A longer visible string</a>')), "Field note");
  assert.equal(
    pendingLabel(
      anchor(
        '<a href="/portfolio/insights"><h2>Automated Insights</h2><p>A research summary long enough to pass forty characters in the link.</p></a>',
      ),
    ),
    "Automated Insights",
  );
  assert.equal(
    pendingLabel(
      anchor(
        '<a href="/design/catalog/button"><p class="catalog-row-title">Button</p><p>The primitive for a single committed action, longer than forty characters.</p></a>',
      ),
    ),
    "Button",
  );
  assert.equal(pendingLabel(anchor("<a href=\"/blog/rhythm\">Short title</a>")), "Short title");
  const long = "This title is deliberately longer than forty characters.";
  assert.equal(pendingLabel(anchor(`<a href="/blog/rhythm">${long}</a>`)), "page");
  assert.equal(long.length >= 40, true);
});

test("copper on the muted pill clears 4.5:1 in both themes", () => {
  const css = readFileSync(new URL("./styles/tokens.css", import.meta.url), "utf8");
  const light = css.slice(0, css.indexOf("@media"));
  const copper = (block: string) => block.match(/--snicol-brand-copper:\s*(#[0-9a-f]{6})/)?.[1];
  const muted = (block: string) => block.match(/--muted:\s*(#[0-9a-f]{6})/)?.[1];
  const lightCopper = copper(light);
  const lightMuted = muted(light);
  const dark = css.slice(css.indexOf("@media"));
  const darkCopper = copper(dark);
  const darkMuted = muted(dark);
  assert.equal(lightCopper, "#b4461f");
  assert.equal(lightMuted, "#f4f3f0");
  assert.equal(darkCopper, "#ff9a6b");
  assert.equal(darkMuted, "#2a2c33");

  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
    const linear = channels.map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
    return (linear[0] ?? 0) * 0.2126 + (linear[1] ?? 0) * 0.7152 + (linear[2] ?? 0) * 0.0722;
  };
  const ratio = (foreground: string, background: string) => {
    const [lighter, darker] = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
    return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
  };
  if (!lightCopper || !lightMuted || !darkCopper || !darkMuted) throw new Error("missing token");
  const lightRatio = ratio(lightCopper, lightMuted);
  const darkRatio = ratio(darkCopper, darkMuted);
  assert.ok(lightRatio >= 4.5, `light ${lightRatio.toFixed(2)}`);
  assert.ok(darkRatio >= 4.5, `dark ${darkRatio.toFixed(2)}`);
  console.log(`contrast light ${lightRatio.toFixed(2)} dark ${darkRatio.toFixed(2)}`);
});
