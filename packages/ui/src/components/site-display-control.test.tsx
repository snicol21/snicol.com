import assert from "node:assert/strict";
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
  (globalThis as Record<string, unknown>)[key] = value;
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
  const system = screen.getByRole("radio", { name: "Match system theme" });
  assert.equal(system.getAttribute("aria-checked"), "true");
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
  assert.equal(screen.getByRole("radio", { name: "Dark theme" }).getAttribute("aria-checked"), "true");
});
