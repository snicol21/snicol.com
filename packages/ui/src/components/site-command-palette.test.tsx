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
  HTMLAnchorElement: dom.window.HTMLAnchorElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  Element: dom.window.Element,
  DocumentFragment: dom.window.DocumentFragment,
  Node: dom.window.Node,
  Event: dom.window.Event,
  KeyboardEvent: dom.window.KeyboardEvent,
  MouseEvent: dom.window.MouseEvent,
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

const { render, screen, cleanup, fireEvent, waitFor } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");
const { SiteShell } = await import("./site-shell");
const { commandNavigation } = await import("./site-command-palette");
const { themeStorageKey } = await import("../theme");
const { publishedPostsRequestUrl } = await import("../command-posts");
const { publishedTilRequestUrl } = await import("../command-til");
const { commandCatalog, filterCommandItems, designSectionLinks } = await import("../command-items");

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const shellCss = readFileSync(new URL("../styles/site-shell.css", import.meta.url), "utf8");
const motionCss = readFileSync(new URL("../styles/motion.css", import.meta.url), "utf8");
let reducedMotion = false;
const assigned: string[] = [];
const fetchCalls: string[] = [];
let fetchImpl: typeof fetch = async () =>
  new Response(JSON.stringify({ docs: [] }), { status: 200, headers: { "content-type": "application/json" } });

function installMatchMedia() {
  window.matchMedia = (query: string) => {
    const reduced = query === reducedMotionQuery;
    const media = {
      get matches() {
        return reduced ? reducedMotion : false;
      },
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent() {
        return true;
      },
    };
    return media as unknown as MediaQueryList;
  };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

installMatchMedia();
window.HTMLElement.prototype.scrollIntoView = () => {};

beforeEach(() => {
  cleanup();
  reducedMotion = false;
  assigned.length = 0;
  fetchCalls.length = 0;
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.body.style.overflow = "";
  commandNavigation.assign = (href: string) => {
    assigned.push(href);
  };
  fetchImpl = async () => jsonResponse({ docs: [] });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    fetchCalls.push(String(input));
    return fetchImpl(input, init);
  }) as typeof fetch;
});

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

async function openWithShortcut(modifier: "Meta" | "Control") {
  const user = userEvent.setup();
  await user.keyboard(modifier === "Meta" ? "{Meta>}k{/Meta}" : "{Control>}k{/Control}");
  return user;
}

function dialog() {
  return screen.getByRole("dialog", { name: "Command palette" });
}

test("the catalog uses public routes, live design IDs, and signed-in destinations only when signed in", () => {
  const signedOut = commandCatalog({ signedIn: false, posts: [] });
  const signedIn = commandCatalog({ signedIn: true, posts: [{ slug: "how-rhythm-holds", title: "How rhythm holds" }] });
  assert.deepEqual(
    signedOut.filter((item) => item.kind === "link" && item.group !== "Account").map((item) => (item.kind === "link" ? item.href : "")).slice(0, 13),
    ["/", "/portfolio", "/blog", "/design", "/til", "/cli", "/about", "/now", "/uses", "/resume", "https://kindoo.snicol.com", "https://family.snicol.com", "https://leiselrose.com"],
  );
  assert.equal(signedOut.filter((item) => item.kind === "link" && item.href.startsWith("/portfolio/")).length, 8);
  assert.equal(signedOut.some((item) => item.kind === "link" && item.href === "/design/motion" && item.group === "Work & Apps"), true);
  assert.equal(signedOut.some((item) => item.kind === "link" && item.href === "/design/catalog/button" && item.label === "Button"), true);
  const til = signedOut.find((item) => item.kind === "link" && item.href === "/til");
  assert.equal(til?.kind === "link" ? til.label : "", "Today I Learned");
  assert.equal(til?.kind === "link" ? til.group : "", "Writing");
  assert.deepEqual(
    filterCommandItems(signedOut, "til").map((item) => (item.kind === "link" ? item.href : item.id)),
    ["/til"],
  );
  assert.deepEqual(
    filterCommandItems(signedOut, "button").map((item) => (item.kind === "link" ? item.href : item.id)),
    ["/design/catalog/button"],
  );
  assert.equal(
    filterCommandItems(signedOut, "motion").some((item) => item.kind === "link" && item.href === "/design/motion"),
    true,
  );
  assert.deepEqual(
    designSectionLinks.map((section) => section.href),
    [
      "/design#tokens-title",
      "/design#type-title",
      "/design#motion-title",
      "/design#components-title",
      "/design#catalog-title-2",
      "/design#registry-title",
    ],
  );
  const withTil = commandCatalog({
    signedIn: false,
    posts: [],
    tils: [{ slug: "css-has", title: "CSS :has()" }],
  });
  assert.equal(
    withTil.some((item) => item.kind === "link" && item.href === "/til#css-has" && item.group === "Writing"),
    true,
  );
  for (const href of ["/cms", "/notes", "/journal", "/admin", "/account/security"]) {
    assert.equal(
      signedOut.some((item) => item.kind === "link" && item.href === href),
      false,
      href,
    );
    assert.equal(
      signedIn.some((item) => item.kind === "link" && item.href === href),
      true,
      href,
    );
  }
  assert.equal(
    signedIn.some((item) => item.kind === "link" && item.href === "/blog/how-rhythm-holds"),
    true,
  );
  assert.deepEqual(
    filterCommandItems(signedIn, "rhythm").map((item) => item.label),
    ["How rhythm holds"],
  );
});

test("SiteShell shows the command trigger and keeps it out of CMS editor chrome", () => {
  render(<SiteShell pathname="/">{null}</SiteShell>);
  const trigger = screen.getByRole("button", { name: "Open command palette" });
  assert.equal(trigger.classList.contains("site-shell-command-button"), true);
  assert.equal(trigger.classList.contains("site-shell-icon-button"), true);
  cleanup();

  render(
    <SiteShell footer={false} pathname="/cms/collections/posts/1">
      {null}
    </SiteShell>,
  );
  assert.equal(screen.queryByRole("button", { name: "Open command palette" }), null);
  cleanup();
});

test("Cmd+K and Ctrl+K open the palette, focus search, and do not fetch posts before the first open", async () => {
  render(<SiteShell pathname="/">{null}</SiteShell>);
  assert.equal(fetchCalls.length, 0);
  await openWithShortcut("Meta");
  const palette = dialog();
  assert.equal(palette.getAttribute("aria-modal"), "true");
  const search = screen.getByRole("combobox", { name: "Search commands" });
  assert.equal(document.activeElement, search);
  assert.equal(search.getAttribute("aria-expanded"), "true");
  assert.ok(search.getAttribute("aria-controls"));
  await waitFor(() => assert.equal(fetchCalls.length, 2));
  assert.equal(fetchCalls.includes(publishedPostsRequestUrl()), true);
  assert.equal(fetchCalls.includes(publishedTilRequestUrl()), true);

  await openWithShortcut("Meta");
  assert.equal(screen.queryByRole("dialog", { name: "Command palette" }), null);

  await openWithShortcut("Control");
  assert.ok(dialog());
});

test("the shortcut stays quiet inside a page field and still closes from the palette search", async () => {
  const user = userEvent.setup();
  render(
    <SiteShell pathname="/">
      <input aria-label="Page field" />
    </SiteShell>,
  );
  const field = screen.getByRole("textbox", { name: "Page field" });
  field.focus();
  await user.keyboard("{Meta>}k{/Meta}");
  assert.equal(screen.queryByRole("dialog", { name: "Command palette" }), null);

  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  const search = screen.getByRole("combobox", { name: "Search commands" });
  assert.equal(document.activeElement, search);
  await user.keyboard("{Control>}k{/Control}");
  assert.equal(screen.queryByRole("dialog", { name: "Command palette" }), null);
});

test("Escape and the backdrop close the palette and restore the previous focus", async () => {
  const user = userEvent.setup();
  render(
    <SiteShell pathname="/">
      <button type="button">Keep focus</button>
    </SiteShell>,
  );
  const keeper = screen.getByRole("button", { name: "Keep focus" });
  keeper.focus();
  await user.keyboard("{Meta>}k{/Meta}");
  assert.ok(dialog());
  await user.keyboard("{Escape}");
  assert.equal(screen.queryByRole("dialog", { name: "Command palette" }), null);
  assert.equal(document.activeElement === keeper, true);

  const trigger = screen.getByRole("button", { name: "Open command palette" });
  await user.click(trigger);
  const overlay = document.querySelector(".site-command-overlay");
  assert.ok(overlay instanceof HTMLElement);
  fireEvent.mouseDown(overlay);
  assert.equal(screen.queryByRole("dialog", { name: "Command palette" }), null);
  assert.equal(document.activeElement === trigger, true);
});

test("filtering, wrapping arrows, Enter, and the empty state stay keyboard-first", async () => {
  const user = userEvent.setup();
  render(<SiteShell pathname="/">{null}</SiteShell>);
  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  const search = screen.getByRole("combobox", { name: "Search commands" });
  await user.type(search, "resume");
  const options = screen.getAllByRole("option");
  assert.equal(options.length, 1);
  assert.equal(options[0]?.textContent?.includes("Resume"), true);
  assert.equal(options[0]?.getAttribute("aria-selected"), "true");
  assert.equal(search.getAttribute("aria-activedescendant"), options[0]?.id);

  await user.clear(search);
  await user.type(search, "zzzz-no-match");
  assert.equal(document.querySelector(".site-command-empty")?.textContent, "No matches");
  assert.equal(screen.queryByRole("option"), null);

  await user.clear(search);
  const list = screen.getByRole("listbox", { name: "Commands" });
  const all = [...list.querySelectorAll('[role="option"]')];
  assert.ok(all.length > 2);
  await user.keyboard("{ArrowUp}");
  const last = all[all.length - 1];
  assert.equal(last?.getAttribute("aria-selected"), "true");
  await user.keyboard("{ArrowDown}");
  assert.equal(all[0]?.getAttribute("aria-selected"), "true");
  await user.keyboard("{Enter}");
  assert.deepEqual(assigned, ["/"]);
});

test("theme actions write the same storage and data-theme as the display control", async () => {
  const user = userEvent.setup();
  render(<SiteShell pathname="/">{null}</SiteShell>);
  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  await user.click(screen.getByRole("option", { name: /Dark/ }));
  assert.equal(window.localStorage.getItem(themeStorageKey), "dark");
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(screen.getByRole("button", { name: "Switch to light theme" }).getAttribute("aria-label"), "Switch to light theme");

  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  await user.click(screen.getByRole("option", { name: /Light/ }));
  assert.equal(window.localStorage.getItem(themeStorageKey), "light");
  assert.equal(document.documentElement.getAttribute("data-theme"), "light");

  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  await user.click(screen.getByRole("option", { name: /System/ }));
  assert.equal(window.localStorage.getItem(themeStorageKey), "system");
  assert.equal(document.documentElement.hasAttribute("data-theme"), false);
});

test("signed-out palettes hide private routes and signed-in palettes list them", async () => {
  const user = userEvent.setup();
  render(<SiteShell pathname="/">{null}</SiteShell>);
  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  for (const name of ["CMS", "Notes", "Journal", "Admin"]) {
    assert.equal(screen.queryByRole("option", { name: new RegExp(`^${name} /`) }), null, name);
  }
  cleanup();

  render(
    <SiteShell pathname="/" session={{ kind: "known", signedIn: true }}>
      {null}
    </SiteShell>,
  );
  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  for (const name of ["CMS", "Notes", "Journal", "Admin"]) {
    assert.ok(screen.getByRole("option", { name: new RegExp(`^${name} /`) }), name);
  }
});

test("published posts load on first open and a failed feed leaves the rest of the palette", async () => {
  const user = userEvent.setup();
  fetchImpl = async (input) => {
    const url = String(input);
    if (url.includes("/cms/api/til")) {
      return jsonResponse({
        docs: [
          { _status: "published", slug: "css-has", title: "CSS :has()" },
          { _status: "draft", slug: "hidden-til", title: "Hidden TIL" },
        ],
      });
    }
    return jsonResponse({
      docs: [
        { _status: "published", slug: "how-rhythm-holds", title: "How rhythm holds" },
        { _status: "draft", slug: "hidden-draft", title: "Hidden draft" },
      ],
    });
  };
  render(<SiteShell pathname="/">{null}</SiteShell>);
  assert.equal(fetchCalls.length, 0);
  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  await waitFor(() => assert.ok(screen.getByRole("option", { name: /How rhythm holds/ })));
  await waitFor(() => assert.ok(screen.getByRole("option", { name: /CSS :has\(\)/ })));
  assert.equal(screen.queryByRole("option", { name: /Hidden draft/ }), null);
  assert.equal(screen.queryByRole("option", { name: /Hidden TIL/ }), null);
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  assert.equal(fetchCalls.length, 2);
  cleanup();

  fetchImpl = async () => {
    throw new Error("offline");
  };
  render(<SiteShell pathname="/">{null}</SiteShell>);
  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  await waitFor(() => assert.equal(fetchCalls.length, 4));
  assert.ok(screen.getByRole("option", { name: /^Home/ }));
  assert.equal(screen.queryByRole("option", { name: /How rhythm holds/ }), null);
});

test("reduced motion marks the overlay and the stylesheet skips enter motion", async () => {
  const user = userEvent.setup();
  reducedMotion = true;
  render(<SiteShell pathname="/">{null}</SiteShell>);
  await user.click(screen.getByRole("button", { name: "Open command palette" }));
  const overlay = document.querySelector(".site-command-overlay");
  assert.ok(overlay instanceof HTMLElement);
  assert.equal(overlay.getAttribute("data-reduced-motion"), "true");
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.site-command-dialog[\s\S]*animation:\s*none;/);
  assert.match(shellCss, /height:\s*100dvh;/);
  assert.match(shellCss, /env\(safe-area-inset-bottom,\s*0px\)/);
  assert.match(shellCss, /prefers-reduced-motion:\s*no-preference/);
  assert.match(shellCss, /\.site-command-input\s*\{[^}]*border-top-left-radius:\s*calc\(var\(--snicol-radius-md\) - 1px\);/);
  assert.match(shellCss, /\.site-command-input\s*\{[^}]*border-top-right-radius:\s*calc\(var\(--snicol-radius-md\) - 1px\);/);
  assert.match(shellCss, /@media \(min-width: 50rem\)\s*\{\s*\.site-command-overlay\s*\{[^}]*padding-block-start:\s*clamp\(4\.5rem,\s*12vh,\s*7rem\);/);
  assert.match(shellCss, /\.site-command-list\s*\{[^}]*padding-bottom:\s*var\(--snicol-space-3\);/);
});
