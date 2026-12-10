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

const { render, screen, cleanup, act } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");
const { themeChangeEvent, themeStorageKey } = await import("../theme");
const { SiteDisplayControl } = await import("./site-display-control");

const colorSchemeQuery = "(prefers-color-scheme: dark)";
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
let systemDark = false;
let reducedMotion = false;
const schemeListeners = new Set<(event: Event) => void>();

function installMatchMedia() {
  window.matchMedia = (query: string) => {
    const scheme = query === colorSchemeQuery;
    const reduced = query === reducedMotionQuery;
    const media = {
      get matches() {
        if (scheme) return systemDark;
        if (reduced) return reducedMotion;
        return false;
      },
      media: query,
      onchange: null,
      addEventListener(_type: string, listener: (event: Event) => void) {
        if (scheme) schemeListeners.add(listener);
      },
      removeEventListener(_type: string, listener: (event: Event) => void) {
        schemeListeners.delete(listener);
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

function setSystemDark(next: boolean) {
  systemDark = next;
  const event = new window.Event("change");
  for (const listener of schemeListeners) listener(event);
}

function iconShown(name: "sun" | "moon"): string | null {
  const icon = document.querySelector(`[data-icon="${name}"]`);
  assert.ok(icon, `${name} icon is missing`);
  assert.equal(icon.closest("[aria-hidden='true']") instanceof Element, true);
  return icon.getAttribute("data-shown");
}

installMatchMedia();

beforeEach(() => {
  cleanup();
  systemDark = false;
  reducedMotion = false;
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-switch");
  Reflect.deleteProperty(document, "startViewTransition");
});

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("system stays the default and the button names the next theme", () => {
  render(<SiteDisplayControl />);
  const toggle = screen.getByRole("button", { name: "Switch to dark theme" });
  assert.equal(toggle.getAttribute("aria-label"), "Switch to dark theme");
  assert.equal(screen.queryByRole("radio"), null);
  assert.equal(document.documentElement.hasAttribute("data-theme"), false);
  assert.equal(window.localStorage.getItem(themeStorageKey), null);
  assert.equal(iconShown("sun"), "true");
  assert.equal(iconShown("moon"), "false");
});

test("clicking the toggle writes light or dark and never returns to system", async () => {
  const user = userEvent.setup();
  render(<SiteDisplayControl />);
  await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
  assert.equal(window.localStorage.getItem(themeStorageKey), "dark");
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(iconShown("sun"), "false");
  assert.equal(iconShown("moon"), "true");
  assert.equal(screen.getByRole("button", { name: "Switch to light theme" }).getAttribute("aria-label"), "Switch to light theme");

  await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
  assert.equal(window.localStorage.getItem(themeStorageKey), "light");
  assert.equal(document.documentElement.getAttribute("data-theme"), "light");
  assert.equal(iconShown("sun"), "true");
  assert.equal(iconShown("moon"), "false");
});

test("a stored system value stays unset until the toggle chooses the opposite appearance", async () => {
  const user = userEvent.setup();
  window.localStorage.setItem(themeStorageKey, "system");
  render(<SiteDisplayControl />);
  assert.equal(document.documentElement.hasAttribute("data-theme"), false);
  assert.equal(screen.getByRole("button", { name: "Switch to dark theme" }).getAttribute("aria-label"), "Switch to dark theme");

  act(() => setSystemDark(true));
  assert.equal(document.documentElement.hasAttribute("data-theme"), false);
  assert.equal(screen.getByRole("button", { name: "Switch to light theme" }).getAttribute("aria-label"), "Switch to light theme");
  assert.equal(iconShown("moon"), "true");

  await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
  assert.equal(window.localStorage.getItem(themeStorageKey), "light");
  assert.equal(document.documentElement.getAttribute("data-theme"), "light");
});

test("the shared theme event refreshes an open control", () => {
  window.localStorage.setItem(themeStorageKey, "light");
  render(<SiteDisplayControl />);
  assert.equal(iconShown("sun"), "true");
  act(() => {
    window.localStorage.setItem(themeStorageKey, "dark");
    window.dispatchEvent(new Event(themeChangeEvent));
  });
  assert.equal(iconShown("moon"), "true");
});

test("reads an already-stored preference back into the icon and the action name", () => {
  window.localStorage.setItem(themeStorageKey, "dark");
  render(<SiteDisplayControl />);
  assert.equal(screen.getByRole("button", { name: "Switch to light theme" }).getAttribute("aria-label"), "Switch to light theme");
  assert.equal(iconShown("moon"), "true");
  assert.equal(iconShown("sun"), "false");
});

test("keyboard activation changes the theme and the icon", async () => {
  const user = userEvent.setup();
  render(<SiteDisplayControl />);
  const toggle = screen.getByRole("button", { name: "Switch to dark theme" });
  toggle.focus();
  assert.equal(document.activeElement, toggle);
  await user.keyboard("[Space]");
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(iconShown("moon"), "true");
  assert.equal(iconShown("sun"), "false");

  const toLight = screen.getByRole("button", { name: "Switch to light theme" });
  toLight.focus();
  await user.keyboard("{Enter}");
  assert.equal(document.documentElement.getAttribute("data-theme"), "light");
  assert.equal(iconShown("sun"), "true");
  assert.equal(iconShown("moon"), "false");
});

test("a theme click cross-fades and clears the switch flag when the transition finishes", async () => {
  const user = userEvent.setup();
  let finish = () => {};
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let calls = 0;
  document.startViewTransition = (callbackOptions) => {
    calls += 1;
    if (typeof callbackOptions === "function") callbackOptions();
    return {
      finished,
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      skipTransition() {},
      types: new Set<string>(),
    };
  };
  render(<SiteDisplayControl />);
  await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
  assert.equal(calls, 1);
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(document.documentElement.hasAttribute("data-theme-switch"), true);
  finish();
  await act(async () => {
    await finished;
  });
  assert.equal(document.documentElement.hasAttribute("data-theme-switch"), false);
});

test("reduced motion swaps the theme without a view transition", async () => {
  const user = userEvent.setup();
  reducedMotion = true;
  let calls = 0;
  document.startViewTransition = () => {
    calls += 1;
    return {
      finished: Promise.resolve(),
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      skipTransition() {},
      types: new Set<string>(),
    };
  };
  render(<SiteDisplayControl />);
  await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
  assert.equal(calls, 0);
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(document.documentElement.hasAttribute("data-theme-switch"), false);
});

test("reduced motion keeps the theme icons free of transform and animation", () => {
  const css = readFileSync(new URL("../styles/motion.css", import.meta.url), "utf8");
  const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  const iconStart = reduced.lastIndexOf(".site-shell-theme-icon");
  const iconRule = reduced.slice(iconStart, reduced.indexOf("}", iconStart));
  assert.match(iconRule, /transform:\s*none;/);
  assert.match(iconRule, /transition:\s*none;/);
  assert.match(iconRule, /animation:\s*none;/);
  assert.doesNotMatch(iconRule, /@keyframes|animation-name:/);
  assert.doesNotMatch(css, /html,\s*body,\s*\.site-shell-bar\s*\{[^}]*transition-property:/);
});
