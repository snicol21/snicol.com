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

const { render, screen, cleanup } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");
const { themeStorageKey } = await import("../theme");
const { SiteDisplayControl } = await import("./site-display-control");

beforeEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
  dom.window.close();
});

test("defaults to system with no stored preference and exposes all three choices", () => {
  render(<SiteDisplayControl />);
  const group = screen.getByRole("radiogroup", { name: "Site display" });
  assert.equal(group.getAttribute("aria-label"), "Site display");
  const system = screen.getByRole<HTMLInputElement>("radio", { name: "Match system theme" });
  assert.equal(system.checked, true);
  screen.getByRole("radio", { name: "Light theme" });
  screen.getByRole("radio", { name: "Dark theme" });
});

test("selecting light writes the storage key and sets the theme attribute", async () => {
  const user = userEvent.setup();
  render(<SiteDisplayControl />);
  await user.click(screen.getByRole("radio", { name: "Light theme" }));
  assert.equal(window.localStorage.getItem(themeStorageKey), "light");
  assert.equal(document.documentElement.getAttribute("data-theme"), "light");
});

test("selecting dark then system writes the key each time and clears the attribute for system", async () => {
  const user = userEvent.setup();
  render(<SiteDisplayControl />);
  await user.click(screen.getByRole("radio", { name: "Dark theme" }));
  assert.equal(window.localStorage.getItem(themeStorageKey), "dark");
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");

  await user.click(screen.getByRole("radio", { name: "Match system theme" }));
  assert.equal(window.localStorage.getItem(themeStorageKey), "system");
  assert.equal(document.documentElement.hasAttribute("data-theme"), false);
});

test("reads an already-stored preference back as the checked choice", () => {
  window.localStorage.setItem(themeStorageKey, "dark");
  render(<SiteDisplayControl />);
  assert.equal(screen.getByRole<HTMLInputElement>("radio", { name: "Dark theme" }).checked, true);
});

function iconShown(name: "sun" | "moon"): string | null {
  const icon = document.querySelector(`[data-icon="${name}"]`);
  assert.ok(icon, `${name} icon is missing`);
  assert.equal(icon.closest("[aria-hidden='true']") instanceof Element, true);
  return icon.getAttribute("data-shown");
}

test("sun and moon swap with the selected theme and the radio labels stay", async () => {
  const user = userEvent.setup();
  render(<SiteDisplayControl />);
  assert.equal(screen.getByRole("radio", { name: "Light theme" }).getAttribute("aria-label"), "Light theme");
  assert.equal(screen.getByRole("radio", { name: "Dark theme" }).getAttribute("aria-label"), "Dark theme");
  assert.equal(iconShown("sun"), "true");
  assert.equal(iconShown("moon"), "false");

  await user.click(screen.getByRole("radio", { name: "Dark theme" }));
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(iconShown("sun"), "false");
  assert.equal(iconShown("moon"), "true");

  await user.click(screen.getByRole("radio", { name: "Light theme" }));
  assert.equal(document.documentElement.getAttribute("data-theme"), "light");
  assert.equal(iconShown("sun"), "true");
  assert.equal(iconShown("moon"), "false");
});

test("keyboard selection still changes the theme and the icon", async () => {
  const user = userEvent.setup();
  render(<SiteDisplayControl />);
  const dark = screen.getByRole<HTMLInputElement>("radio", { name: "Dark theme" });
  dark.focus();
  assert.equal(document.activeElement, dark);
  await user.keyboard("[Space]");
  assert.equal(dark.checked, true);
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(iconShown("moon"), "true");
  assert.equal(iconShown("sun"), "false");

  const light = screen.getByRole<HTMLInputElement>("radio", { name: "Light theme" });
  light.focus();
  await user.keyboard("[Space]");
  assert.equal(light.checked, true);
  assert.equal(document.documentElement.getAttribute("data-theme"), "light");
  assert.equal(iconShown("sun"), "true");
  assert.equal(iconShown("moon"), "false");
});

test("reduced motion keeps the theme icons free of transform and animation", () => {
  const css = readFileSync(new URL("../styles/motion.css", import.meta.url), "utf8");
  const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  const iconRule = reduced.slice(reduced.lastIndexOf(".site-shell-theme-icon"));
  assert.match(iconRule, /transform:\s*none;/);
  assert.match(iconRule, /transition:\s*none;/);
  assert.match(iconRule, /animation:\s*none;/);
  assert.doesNotMatch(iconRule, /@keyframes|animation-name:/);
});
