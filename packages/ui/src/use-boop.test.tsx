import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const { render, screen, cleanup } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");
const { act } = React;
const { boopDefaults, useBoop } = await import("./use-boop");

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

type MediaListener = (event: Event) => void;

function installMatchMedia(matches: boolean) {
  const listeners = new Set<MediaListener>();
  const media = {
    matches,
    media: reducedMotionQuery,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener(_type: string, listener: MediaListener) {
      listeners.add(listener);
    },
    removeEventListener(_type: string, listener: MediaListener) {
      listeners.delete(listener);
    },
    dispatchEvent() {
      return true;
    },
  };
  window.matchMedia = (query: string) => {
    assert.equal(query, reducedMotionQuery);
    return media as unknown as MediaQueryList;
  };
  return {
    setMatches(next: boolean) {
      media.matches = next;
      const event = new window.Event("change");
      for (const listener of listeners) listener(event);
    },
  };
}

function Probe({
  x = 4,
  y = -6,
  rotation = 12,
  scale = 1.2,
  timing = 400,
}: {
  x?: number;
  y?: number;
  rotation?: number;
  scale?: number;
  timing?: number;
}) {
  const boop = useBoop({ x, y, rotation, scale, timing });
  return (
    <button
      type="button"
      className={boop.className}
      style={boop.style}
      data-booped={boop.dataBooped}
      onMouseEnter={boop.onMouseEnter}
      onFocus={boop.onFocus}
    >
      Boop
    </button>
  );
}

async function waitForReset() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 700));
  });
}

beforeEach(() => {
  cleanup();
  installMatchMedia(false);
});

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("useBoop applies the boop on hover and focus, then returns to rest", async () => {
  const user = userEvent.setup();
  render(<Probe />);
  const button = screen.getByRole("button", { name: "Boop" });
  assert.equal(button.getAttribute("data-booped"), "false");
  assert.equal(button.className, "snicol-boop");

  await user.hover(button);
  assert.equal(button.getAttribute("data-booped"), "true");
  assert.equal(button.style.getPropertyValue("--snicol-boop-x"), "4px");
  assert.equal(button.style.getPropertyValue("--snicol-boop-y"), "-6px");
  assert.equal(button.style.getPropertyValue("--snicol-boop-rotation"), "12deg");
  assert.equal(button.style.getPropertyValue("--snicol-boop-scale"), "1.2");

  await waitForReset();
  assert.equal(button.getAttribute("data-booped"), "false");

  await user.tab();
  assert.equal(button.getAttribute("data-booped"), "true");
  await waitForReset();
  assert.equal(button.getAttribute("data-booped"), "false");
});

test("useBoop does nothing when reduced motion is requested", async () => {
  const user = userEvent.setup();
  installMatchMedia(true);
  render(<Probe />);
  const button = screen.getByRole("button", { name: "Boop" });

  await user.hover(button);
  assert.equal(button.getAttribute("data-booped"), "false");
  await user.tab();
  assert.equal(button.getAttribute("data-booped"), "false");
});

test("useBoop returns to rest when reduced motion starts during a boop", async () => {
  const user = userEvent.setup();
  const media = installMatchMedia(false);
  render(<Probe timing={2000} />);
  const button = screen.getByRole("button", { name: "Boop" });

  await user.hover(button);
  assert.equal(button.getAttribute("data-booped"), "true");
  await act(async () => {
    media.setMatches(true);
  });
  assert.equal(button.getAttribute("data-booped"), "false");
});

test("boop CSS fallbacks match the hook defaults", async () => {
  const motionCss = await readFile(new URL("./styles/motion.css", import.meta.url), "utf8");
  assert.ok(motionCss.includes(`--snicol-boop-x, ${boopDefaults.x}px`));
  assert.ok(motionCss.includes(`--snicol-boop-y, ${boopDefaults.y}px`));
  assert.ok(motionCss.includes(`--snicol-boop-rotation, ${boopDefaults.rotation}deg`));
  assert.ok(motionCss.includes(`--snicol-boop-scale, ${boopDefaults.scale}`));
});
