import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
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
  (globalThis as Record<string, unknown>)[key] = value;
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const { DisplayControl } = await import("./display-control");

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

test("DisplayControl changes the visible theme and persists pointer choices", async () => {
  const user = userEvent.setup();
  render(<DisplayControl />);

  assert.equal(
    screen.getByRole("heading", { name: "Site display", level: 2 }).textContent,
    "Site display",
  );
  assert.equal(
    screen.getByRole("radiogroup", { name: "Site display" }).getAttribute("aria-label"),
    "Site display",
  );
  assert.equal(
    screen.getByText("Display follows your system theme.").textContent,
    "Display follows your system theme.",
  );
  await user.click(screen.getByRole("radio", { name: "Use dark" }));

  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(window.localStorage.getItem("snicol-design-theme"), "dark");
  assert.equal(
    screen.getByText("Dark theme is on.").textContent,
    "Dark theme is on.",
  );

  cleanup();
  render(<DisplayControl />);
  assert.equal(
    screen.getByRole("radio", { name: "Use dark" }).getAttribute("aria-checked"),
    "true",
  );
  assert.equal(screen.getByText("Dark theme is on.").textContent, "Dark theme is on.");
});

test("DisplayControl applies the same theme through keyboard selection", async () => {
  const user = userEvent.setup();
  render(<DisplayControl />);

  const system = screen.getByRole("radio", { name: "Follow system" });
  system.focus();
  await user.keyboard("[ArrowRight][ArrowRight][Space]");

  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(window.localStorage.getItem("snicol-design-theme"), "dark");
  assert.equal(
    screen.getByRole("radio", { name: "Use dark" }).getAttribute("aria-checked"),
    "true",
  );
  assert.equal(screen.getByText("Dark theme is on.").textContent, "Dark theme is on.");
});
