import assert from "node:assert/strict";
import { after, before, test } from "node:test";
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
const React = await import("react");
const { siteRoutes } = await import("../site-routes");
const { SiteShell } = await import("./site-shell");

after(() => {
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
  dom.window.close();
});

before(() => cleanup());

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
    const link = screen.getByRole("link", { name: route.label });
    assert.ok(link.classList.contains("snicol-boop"), `${route.label} should boop`);
    assert.equal(link.getAttribute("data-booped"), "false");
    assert.equal(link.style.getPropertyValue("--snicol-boop-x"), "1px");
    assert.equal(link.style.getPropertyValue("--snicol-boop-y"), "-1px");
    assert.equal(link.style.getPropertyValue("--snicol-boop-rotation"), "0deg");
    assert.equal(link.style.getPropertyValue("--snicol-boop-scale"), "1.02");
  }
  cleanup();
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
