import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { snicolTheme } from "../tokens";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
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

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const { render, screen, cleanup } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");
const { siteRoutes } = await import("../site-routes");
const { SiteShell } = await import("./site-shell");

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const shellCss = readFileSync(new URL("../styles/site-shell.css", import.meta.url), "utf8");
const motionCss = readFileSync(new URL("../styles/motion.css", import.meta.url), "utf8");

let reducedMotion = false;
const reducedListeners = new Set<(event: Event) => void>();

function installMatchMedia() {
  window.matchMedia = (query: string) => {
    const reduced = query === reducedMotionQuery;
    const media = {
      get matches() {
        return reduced ? reducedMotion : false;
      },
      media: query,
      onchange: null,
      addEventListener(_type: string, listener: (event: Event) => void) {
        if (reduced) reducedListeners.add(listener);
      },
      removeEventListener(_type: string, listener: (event: Event) => void) {
        reducedListeners.delete(listener);
      },
      addListener() {},
      removeListener() {},
      dispatchEvent() {
        return true;
      },
    };
    return media as unknown as MediaQueryList;
  };
}

function setReducedMotion(next: boolean) {
  reducedMotion = next;
  const event = new window.Event("change");
  for (const listener of reducedListeners) listener(event);
}

function luminance(hex: string) {
  const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrastRatio(first: string, second: string) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

function routeLamp(label: string) {
  const link = screen.getByRole("link", { name: label });
  const lamp = link.querySelector(".site-shell-route-lamp");
  assert.ok(lamp instanceof HTMLElement, `${label} is missing its lamp`);
  return { link, lamp };
}

installMatchMedia();

after(() => {
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
  dom.window.close();
});

beforeEach(() => {
  cleanup();
  setReducedMotion(false);
});

test("SiteShell renders the wordmark, every route, and the passed-in content", () => {
  render(
    <SiteShell activeSection="home">
      <p>Page body</p>
    </SiteShell>,
  );
  const nav = screen.getByRole("navigation", { name: "Primary" });
  for (const route of siteRoutes) {
    const link = screen.getByRole("link", { name: route.label });
    assert.equal(link.getAttribute("href"), route.path);
    assert.ok(nav.contains(link));
  }
  assert.equal(screen.getByText("Page body").textContent, "Page body");
  const wordmark = screen.getByRole("link", { name: "Snicol" });
  assert.equal(wordmark.classList.contains("snicol-boop"), false);
  for (const route of siteRoutes) {
    const { link, lamp } = routeLamp(route.label);
    assert.ok(link.classList.contains("snicol-boop"), `${route.label} should boop`);
    assert.equal(link.getAttribute("data-booped"), "false");
    assert.equal(link.style.getPropertyValue("--snicol-boop-x"), "1px");
    assert.equal(link.style.getPropertyValue("--snicol-boop-y"), "-1px");
    assert.equal(link.style.getPropertyValue("--snicol-boop-rotation"), "0deg");
    assert.equal(link.style.getPropertyValue("--snicol-boop-scale"), "1.02");
    assert.equal(lamp.getAttribute("aria-hidden"), "true");
    assert.ok(lamp.classList.contains("snicol-boop"), `${route.label} lamp should wiggle`);
    assert.equal(lamp.getAttribute("data-booped"), "false");
    assert.equal(lamp.style.getPropertyValue("--snicol-boop-x"), "0px");
    assert.equal(lamp.style.getPropertyValue("--snicol-boop-y"), "-2px");
    assert.equal(lamp.style.getPropertyValue("--snicol-boop-rotation"), "8deg");
    assert.equal(lamp.style.getPropertyValue("--snicol-boop-scale"), "1.1");
  }
  cleanup();
});

test("wordmark uses the display face, semibold weight, and tight tracking", () => {
  const wordmark = shellCss.slice(shellCss.indexOf(".site-shell-wordmark"), shellCss.indexOf(".site-shell-nav"));
  assert.match(wordmark, /font-family:\s*var\(--font-display\);/);
  assert.match(wordmark, /font-weight:\s*var\(--snicol-font-weight-semibold\);/);
  assert.match(wordmark, /letter-spacing:\s*var\(--snicol-letter-spacing-tight\);/);
  assert.doesNotMatch(wordmark, /#[0-9a-fA-F]{3,8}|Newsreader|Bricolage|font-family:\s*"/);
});

test("exactly one route carries aria-current for each valid activeSection", () => {
  for (const activeRoute of siteRoutes) {
    render(<SiteShell activeSection={activeRoute.id}>{null}</SiteShell>);
    const current = screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page");
    assert.equal(current.length, 1, `expected exactly one aria-current link for ${activeRoute.id}`);
    assert.equal(current[0].textContent, activeRoute.label);
    cleanup();
  }
});

test("the active lamp uses brand-pop on the muted pill at AA contrast", () => {
  assert.match(
    shellCss,
    /\.site-shell-route\[data-active="true"\]\s*\{[^}]*background:\s*var\(--muted\);/,
  );
  assert.match(
    shellCss,
    /\.site-shell-route\[data-active="true"\] \.site-shell-route-lamp\s*\{[^}]*background:\s*var\(--brand-pop\);/,
  );
  assert.doesNotMatch(shellCss, /#[0-9a-fA-F]{3,8}/);

  for (const scheme of ["light", "dark"] as const) {
    const colors = snicolTheme.colors[scheme];
    const ratio = contrastRatio(colors.brandPop, colors.muted);
    assert.ok(ratio >= 3, `${scheme} brand-pop on muted is ${ratio.toFixed(2)}:1`);
  }
});

test("omitting activeSection marks no route as current", () => {
  render(<SiteShell>{null}</SiteShell>);
  const links = screen.getAllByRole("link");
  assert.equal(
    links.filter((link) => link.getAttribute("aria-current") === "page").length,
    0,
  );
  assert.equal(
    links.filter((link) => link.getAttribute("data-active") === "true").length,
    0,
  );
  cleanup();
});

test("hover wiggles the lamp without rotating the pill, and reduced motion stays at rest", async () => {
  const user = userEvent.setup();
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.snicol-boop\[data-booped="true"\]/);
  assert.match(reduced, /transform:\s*none;/);

  render(<SiteShell activeSection="home">{null}</SiteShell>);
  const { link, lamp } = routeLamp("Home");
  await user.hover(link);
  assert.equal(link.getAttribute("data-booped"), "true");
  assert.equal(lamp.getAttribute("data-booped"), "true");
  assert.equal(link.style.getPropertyValue("--snicol-boop-rotation"), "0deg");
  assert.equal(lamp.style.getPropertyValue("--snicol-boop-rotation"), "8deg");
  cleanup();

  setReducedMotion(true);
  render(<SiteShell activeSection="work">{null}</SiteShell>);
  const work = routeLamp("Work");
  await user.hover(work.link);
  assert.equal(work.link.getAttribute("data-booped"), "false");
  assert.equal(work.lamp.getAttribute("data-booped"), "false");
  work.link.focus();
  assert.equal(work.link.getAttribute("data-booped"), "false");
  assert.equal(work.lamp.getAttribute("data-booped"), "false");
  cleanup();
});
