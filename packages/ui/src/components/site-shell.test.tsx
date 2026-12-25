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
  HTMLAnchorElement: dom.window.HTMLAnchorElement,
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

const { render, screen, cleanup, act, within } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");
const { siteRoutes, visibleFooterGroups, visibleSiteMenuGroups } = await import("../site-routes");
const { SiteShell, backNavigation } = await import("./site-shell");
const { stateWithDepth } = await import("../site-routes");
const { SiteBackdrop } = await import("./site-backdrop");
const { closeProgress, comOpacity, isPlainWordmarkClick, leavingOpacity, packOffset, packedX, springValue, wordmarkClickStays, wordmarkFrames, wordmarkMotionEnd } = await import("./wordmark-intro");

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const shellCss = readFileSync(new URL("../styles/site-shell.css", import.meta.url), "utf8");
const motionCss = readFileSync(new URL("../styles/motion.css", import.meta.url), "utf8");
const tokenCss = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");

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
  const nav = screen.getByRole("navigation", { name: "Primary" });
  const link = [...nav.querySelectorAll("a")].find((node) => node.textContent === label);
  assert.ok(link instanceof HTMLElement, `${label} is missing from the primary nav`);
  const lamp = link.querySelector(".site-shell-route-lamp");
  assert.ok(lamp instanceof HTMLElement, `${label} is missing its lamp`);
  return { link, lamp };
}

const privateMenuHrefs = ["/notes", "/journal", "/cms", "/admin", "/account/security"] as const;

function menuGroups(menu: ParentNode) {
  return [...menu.querySelectorAll('[role="group"]')].map((group) => {
    const labelledBy = group.getAttribute("aria-labelledby");
    const heading = labelledBy ? document.getElementById(labelledBy) : null;
    assert.ok(heading instanceof HTMLElement, "each group points at its heading");
    const inAccount = heading.tagName === "SUMMARY";
    if (!inAccount) {
      assert.equal(group.contains(heading), true);
      assert.equal(heading.className, "site-shell-menu-heading");
      assert.equal(heading.tabIndex < 0, true);
    }
    assert.equal(heading.closest("a, button"), null);
    return {
      label: heading.textContent,
      items: [...group.querySelectorAll("a, button")].map((node) => node.textContent),
    };
  });
}

function assertNoAccount() {
  assert.equal(document.querySelector(".site-shell-account"), null);
  assert.equal(screen.queryByRole("button", { name: "Account menu" }), null);
  assert.equal(screen.queryByRole("link", { name: "Account" }), null);
}

function assertSignedInAccount() {
  const trigger = screen.getByRole("button", { name: "Account menu" });
  assert.equal(trigger.classList.contains("site-shell-account-button"), true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  const menuId = trigger.getAttribute("aria-controls");
  assert.ok(menuId);
  const menu = document.getElementById(menuId);
  assert.ok(menu instanceof HTMLElement);
  assert.equal(menu.hidden, true);
  assert.deepEqual(
    [...menu.querySelectorAll("a")].map((link) => [link.textContent, link.getAttribute("href")]),
    [
      ["Notes", "/notes"],
      ["Journal", "/journal"],
      ["Admin", "/admin"],
      ["Security", "/account/security"],
      ["CMS", "/cms"],
    ],
  );
  const signOut = menu.querySelector("form");
  assert.equal(signOut?.getAttribute("action"), "/logout");
  assert.equal(signOut?.getAttribute("method"), "post");
  assert.equal(signOut?.querySelector("button")?.textContent, "Sign out");
}

function assertSignedOutMenu(menu: HTMLElement) {
  assert.deepEqual(menuGroups(menu), [
    { label: "Writing", items: ["Blog", "Today I Learned"] },
    { label: "Work & Apps", items: ["Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose"] },
    { label: "About", items: ["About", "Now", "Uses", "Resume"] },
    { label: "Account", items: ["Sign in"] },
  ]);
  const signIn = menu.querySelector('a[href="/login"]');
  assert.equal(signIn?.textContent, "Sign in");
  assert.equal(signIn?.closest('[role="group"]')?.getAttribute("aria-labelledby")?.endsWith("-account"), true);
  assert.equal(menu.querySelector(".site-shell-menu-sign-in"), null);
  for (const href of privateMenuHrefs) {
    assert.equal(menu.querySelector(`a[href="${href}"]`), null, href);
  }
  assert.equal(menu.querySelector("form"), null);
  assert.equal(menu.querySelector("button"), null);
  assert.equal(menu.textContent?.includes("Sign out"), false);
  assert.equal(menu.textContent?.includes("Notes"), false);
  assert.equal(menu.textContent?.includes("Journal"), false);
  assert.equal(menu.textContent?.includes("CMS"), false);
  assert.equal(menu.textContent?.includes("Admin"), false);
  assert.deepEqual(
    [...menu.querySelectorAll("a, button")].map((node) => node.textContent),
    ["Home", "Blog", "Today I Learned", "Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose", "About", "Now", "Uses", "Resume", "Sign in"],
  );
}

installMatchMedia();

after(() => {
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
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
  assert.deepEqual(
    [...nav.querySelectorAll("a")].map((link) => link.textContent),
    ["Home", "Portfolio", "Blog", "Design"],
  );
  assertNoAccount();
  assert.equal(screen.getByRole("button", { name: "Open menu" }).classList.contains("site-shell-menu-button"), true);
  for (const route of siteRoutes) {
    const link = [...nav.querySelectorAll("a")].find((node) => node.textContent === route.label);
    assert.ok(link instanceof HTMLElement, route.label);
    assert.equal(link.getAttribute("href"), route.path);
    assert.ok(nav.contains(link));
  }
  assert.equal(screen.getByText("Page body").textContent, "Page body");
  const wordmark = screen.getByRole("link", { name: "snicol.com, home" });
  assert.equal(wordmark.textContent, "snicol.com");
  assert.equal(wordmark.querySelector(".site-shell-wordmark-s")?.textContent, "s");
  assert.equal(wordmark.querySelector(".site-shell-wordmark-com")?.textContent, ".com");
  assert.equal(wordmark.classList.contains("snicol-boop"), false);
  assert.equal(wordmark.classList.contains("snicol-bar"), true);
  for (const route of siteRoutes) {
    const { link, lamp } = routeLamp(route.label);
    assert.equal(link.classList.contains("snicol-boop"), false, `${route.label} should not boop`);
    assert.equal(link.classList.contains("snicol-bar"), true);
    assert.equal(link.hasAttribute("data-booped"), false);
    assert.equal(lamp.getAttribute("aria-hidden"), "true");
    assert.equal(lamp.classList.contains("snicol-boop"), false, `${route.label} lamp should stay still`);
    assert.equal(lamp.hasAttribute("data-booped"), false);
    assert.equal(lamp.getAttribute("style"), null);
  }
  cleanup();
});

// The standalone corner button is also named Back. It sits in the DOM and CSS hides it, so scope top bar queries to the bar.
function topBack() {
  const bar = document.querySelector(".site-shell-bar");
  assert.ok(bar instanceof HTMLElement);
  return within(bar).getByRole("link", { name: /^Back to / });
}

function queryTopBack() {
  const bar = document.querySelector(".site-shell-bar");
  return bar instanceof HTMLElement ? within(bar).queryByRole("link", { name: /^Back to / }) : null;
}

test("Skip to content is the first tab stop and points at the main target", async () => {
  const user = userEvent.setup();
  render(
    <SiteShell pathname="/blog/how-rhythm-holds">
      <button type="button">First control</button>
    </SiteShell>,
  );
  const skip = screen.getByRole("link", { name: "Skip to content" });
  const shell = document.querySelector(".site-shell");
  const main = document.querySelector(".site-shell-main");
  assert.ok(shell instanceof HTMLElement);
  assert.equal(shell.firstElementChild, skip);
  assert.equal(skip.getAttribute("href"), "#main-content");
  assert.equal(skip.classList.contains("site-shell-skip"), true);
  assert.ok(main instanceof HTMLElement);
  assert.equal(main.id, "main-content");
  assert.equal(main.getAttribute("tabindex"), "-1");
  assert.equal(main.contains(screen.getByRole("button", { name: "First control" })), true);
  const brand = document.querySelector(".site-shell-brand");
  assert.equal(brand?.firstElementChild, topBack());

  await user.tab();
  assert.equal(document.activeElement, skip);

  const skipCss = shellCss.slice(shellCss.indexOf(".site-shell-skip {"), shellCss.indexOf(".site-shell-skip:focus-visible"));
  assert.match(skipCss, /position:\s*fixed/);
  assert.match(skipCss, /transform:\s*translateY\(-200%\)/);
  assert.doesNotMatch(skipCss, /transition/);
  assert.match(
    shellCss,
    /\.site-shell-skip:focus-visible\s*\{[^}]*inset-block-start:\s*calc\(var\(--snicol-bar-height\) \+ var\(--snicol-space-2\)\)/,
  );
  assert.match(shellCss, /\.site-shell-skip:focus-visible\s*\{[^}]*transform:\s*translateY\(0\)/);
  assert.match(shellCss, /\.site-shell-skip:focus-visible\s*\{[^}]*box-shadow:\s*0 0 0 7px var\(--background\)/);
  const focusedSkip = shellCss.slice(
    shellCss.indexOf(".site-shell-skip:focus-visible"),
    shellCss.indexOf(".site-shell-main:focus"),
  );
  assert.doesNotMatch(focusedSkip, /transition/);
  assert.match(shellCss, /\.site-shell-main:focus\s*\{[^}]*outline:\s*none/);
  const printCss = shellCss.slice(shellCss.indexOf("@media print"));
  assert.match(printCss, /\.site-shell-skip\s*\{[^}]*display:\s*none/);
  cleanup();
});

test("wordmark uses the display face, semibold weight, and tight tracking", () => {
  const wordmark = shellCss.slice(shellCss.indexOf(".site-shell-wordmark"), shellCss.indexOf(".site-shell-nav"));
  assert.match(wordmark, /font-family:\s*var\(--font-display\);/);
  assert.match(wordmark, /font-weight:\s*var\(--snicol-font-weight-semibold\);/);
  assert.match(wordmark, /letter-spacing:\s*var\(--snicol-letter-spacing-tight\);/);
  assert.doesNotMatch(wordmark, /#[0-9a-fA-F]{3,8}|Newsreader|Bricolage|font-family:\s*"/);
});

test("exactly one primary route carries aria-current for each valid activeSection", () => {
  for (const activeRoute of siteRoutes) {
    render(<SiteShell activeSection={activeRoute.id}>{null}</SiteShell>);
    const primary = screen.getByRole("navigation", { name: "Primary" });
    const current = [...primary.querySelectorAll("a")].filter((link) => link.getAttribute("aria-current") === "page");
    assert.equal(current.length, 1, `expected exactly one aria-current link for ${activeRoute.id}`);
    assert.equal(current[0]?.textContent, activeRoute.label);
    const footer = screen.getByRole("navigation", { name: "Footer" });
    const footerCurrent = [...footer.querySelectorAll("a")].filter((link) => link.getAttribute("aria-current") === "page");
    const menuCurrent = [...document.querySelectorAll(".site-shell-menu a")].filter(
      (link) => link.getAttribute("aria-current") === "page",
    );
    if (activeRoute.id === "home") {
      assert.equal(footerCurrent.length, 1, activeRoute.id);
      assert.equal(footerCurrent[0]?.getAttribute("href"), "/");
      assert.equal(menuCurrent.length, 1, activeRoute.id);
      assert.equal(menuCurrent[0]?.textContent, "Home");
    } else {
      assert.equal(footerCurrent.length, 1, activeRoute.id);
      assert.equal(footerCurrent[0]?.getAttribute("href"), activeRoute.path);
      assert.equal(menuCurrent.length, 1, activeRoute.id);
      assert.equal(menuCurrent[0]?.textContent, activeRoute.label);
    }
    cleanup();
  }

  for (const pathname of ["/admin", "/admin/notes"]) {
    render(
      <SiteShell session={{ kind: "known", signedIn: true }} pathname={pathname}>
        {null}
      </SiteShell>,
    );
    assertSignedInAccount();
    const menu = document.querySelector(".site-shell-menu");
    assert.ok(menu instanceof HTMLElement);
    const current = [...menu.querySelectorAll("a")].filter((link) => link.getAttribute("aria-current") === "page");
    assert.equal(current.length, 1, pathname);
    assert.equal(current[0]?.textContent, "Admin");
    assert.equal(current[0]?.getAttribute("href"), "/admin");
    cleanup();
  }

  for (const pathname of ["/", "/administrator", "/admin-console", "/portfolio"]) {
    render(
      <SiteShell session={{ kind: "known", signedIn: true }} pathname={pathname}>
        {null}
      </SiteShell>,
    );
    assertSignedInAccount();
    const menu = document.querySelector(".site-shell-menu");
    assert.ok(menu instanceof HTMLElement);
    const current = [...menu.querySelectorAll("a")].filter((link) => link.getAttribute("aria-current") === "page");
    assert.equal(current.length, 0, pathname);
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
  assert.doesNotMatch(shellCss.replace(/mask-image:[^;]+;/g, ""), /#[0-9a-fA-F]{3,8}/);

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

test("the route lamp fades in place and does not transform", async () => {
  const user = userEvent.setup();
  assert.doesNotMatch(shellCss, /\.site-shell-route-lamp[^{]*\{[^}]*(?:translate|scale|rotate)/);
  assert.doesNotMatch(motionCss, /\.site-shell-route-lamp[^{]*\{[^}]*(?:translate|scale|rotate)/);
  assert.doesNotMatch(motionCss, /site-shell-route-lamp\[data-booped/);

  const hover = shellCss.slice(shellCss.indexOf("@media (hover: hover) and (pointer: fine)"));
  assert.match(hover, /hover:\s*hover/);
  assert.match(hover, /pointer:\s*fine/);
  assert.match(
    hover,
    /\.site-shell-route:not\(\[data-active="true"\]\):hover \.site-shell-route-lamp\s*\{[^}]*opacity:\s*1;/,
  );
  assert.match(shellCss, /\.site-shell-route-lamp\s*\{[^}]*background:\s*var\(--muted-foreground\);/);
  assert.match(shellCss, /\.site-shell-route-lamp\s*\{[^}]*opacity:\s*0;/);
  assert.match(
    shellCss,
    /\.site-shell-route\[data-active="true"\] \.site-shell-route-lamp\s*\{[^}]*opacity:\s*1;/,
  );

  const moving = motionCss.slice(
    motionCss.indexOf("@media (prefers-reduced-motion: no-preference)"),
    motionCss.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  assert.match(moving, /\.site-shell-route-lamp\s*\{[^}]*transition-property:\s*opacity;/);
  assert.match(moving, /\.site-shell-route-lamp\s*\{[^}]*var\(--snicol-duration-color-exit\)/);
  assert.match(moving, /\.site-shell-route-lamp\s*\{[^}]*var\(--snicol-ease-out\)/);
  assert.match(
    moving,
    /\.site-shell-route:not\(\[data-active="true"\]\):hover \.site-shell-route-lamp\s*\{[^}]*var\(--snicol-duration-color-enter\)/,
  );
  assert.match(moving, /\.site-shell-route\.snicol-bar:active\s*\{[^}]*transform:\s*none;/);

  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.site-shell-route-lamp\s*\{[^}]*transition:\s*none;/);
  assert.match(reduced, /\.site-shell-route-lamp\s*\{[^}]*transform:\s*none;/);

  render(<SiteShell activeSection="home">{null}</SiteShell>);
  const home = routeLamp("Home");
  await user.hover(home.link);
  assert.equal(home.lamp.classList.contains("snicol-boop"), false);
  assert.equal(home.lamp.hasAttribute("data-booped"), false);
  assert.equal(home.lamp.getAttribute("style"), null);
  assert.equal(home.link.style.transform, "");
  cleanup();

  setReducedMotion(true);
  render(<SiteShell activeSection="work">{null}</SiteShell>);
  const work = routeLamp("Portfolio");
  await user.hover(work.link);
  work.link.focus();
  assert.equal(work.lamp.hasAttribute("data-booped"), false);
  assert.equal(work.lamp.getAttribute("style"), null);
  cleanup();
});

test("the footer can stay off without dropping the bar", () => {
  render(<SiteShell footer={false}>{null}</SiteShell>);
  assert.equal(screen.queryByRole("contentinfo"), null);
  assert.ok(screen.getByRole("navigation", { name: "Primary" }));
  cleanup();
});

test("the footer lists the site routes, published contacts, and copyright inside the shared frame", () => {
  render(<SiteShell activeSection="home" pathname="/">{null}</SiteShell>);
  assert.equal(document.querySelectorAll(".site-frame").length, 4);
  assert.ok(document.querySelector(".to-top-rail > .site-frame") instanceof HTMLElement);
  assert.match(shellCss, /\.site-frame\s*\{[^}]*width:\s*min\(100%,\s*70rem\);/);
  assert.match(shellCss, /\.site-frame\s*\{[^}]*margin-inline:\s*auto;/);
  const footer = screen.getByRole("contentinfo");
  const nav = screen.getByRole("navigation", { name: "Footer" });
  assert.ok(footer.contains(nav));
  const footerSource = readFileSync(new URL("./site-footer.tsx", import.meta.url), "utf8");
  assert.match(footerSource, /visibleFooterGroups/);
  assert.doesNotMatch(footerSource, /siteFooterRoutes/);
  const publicFooterLinks = [
    ["Blog", "/blog"],
    ["Today I Learned", "/til"],
    ["Portfolio", "/portfolio"],
    ["Design", "/design"],
    ["CLI", "/cli"],
    ["Kindoo↗", "https://kindoo.snicol.com"],
    ["Family Story↗", "https://family.snicol.com"],
    ["Leisel Rose↗", "https://leiselrose.com"],
    ["Home", "/"],
    ["About", "/about"],
    ["Now", "/now"],
    ["Uses", "/uses"],
    ["Resume", "/resume"],
  ];
  const menuLinks = () =>
    visibleFooterGroups().flatMap((group) =>
      group.items.flatMap((item) => {
        if (item.kind === "sign-out") return [];
        const label = item.kind === "external" ? `${item.label}↗` : item.label;
        return [[label, item.kind === "external" ? item.href : item.path]];
      }),
    );
  const footerLinks = (root: ParentNode) =>
    [...root.querySelectorAll(".site-footer-links a")].map((link) => [link.textContent, link.getAttribute("href")]);
  assert.deepEqual(footerLinks(nav), menuLinks());
  assert.deepEqual(footerLinks(nav), publicFooterLinks);
  for (const [text] of footerLinks(nav)) {
    assert.equal(text?.includes(" / "), false, text ?? "");
  }
  const signedOutFooter = nav.innerHTML;
  for (const token of [
    'href="/login"',
    'href="/notes"',
    'href="/journal"',
    'href="/cms"',
    'href="/admin"',
    "Sign in",
    "CMS",
    "Admin",
    "Sign out",
  ]) {
    assert.equal(signedOutFooter.includes(token), false, token);
  }
  assert.deepEqual(
    [...nav.querySelectorAll(".site-footer-heading")].map((heading) => heading.textContent),
    ["Writing", "Work & Apps", "About"],
  );
  assert.equal(nav.querySelectorAll(".site-footer-group").length, 3);
  assert.equal(nav.querySelector(".site-footer-sep"), null);
  assert.match(shellCss, /\.site-shell-main\s*\{[^}]*padding-bottom:\s*var\(--snicol-space-8\);/);
  assert.match(shellCss, /\.site-footer-groups\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
  assert.match(shellCss, /\.site-footer-groups\s*\{[^}]*gap:\s*1\.5rem;/);
  assert.match(shellCss, /\.site-footer-group\[data-footer-group="writing"\]\s*\{[^}]*grid-column:\s*1;/);
  assert.match(shellCss, /\.site-footer-group\[data-footer-group="writing"\]\s*\{[^}]*grid-row:\s*1;/);
  assert.match(shellCss, /\.site-footer-group\[data-footer-group="work"\]\s*\{[^}]*grid-column:\s*2;/);
  assert.match(shellCss, /\.site-footer-group\[data-footer-group="work"\]\s*\{[^}]*grid-row:\s*1\s*\/\s*span 2;/);
  assert.match(shellCss, /\.site-footer-group\[data-footer-group="about"\]\s*\{[^}]*grid-column:\s*1;/);
  assert.match(shellCss, /\.site-footer-group\[data-footer-group="about"\]\s*\{[^}]*grid-row:\s*2;/);
  assert.match(shellCss, /@media \(min-width: 768px\)\s*\{\s*\.site-footer-groups\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/);
  assert.equal(nav.querySelector('[data-footer-group="writing"]')?.querySelector(".site-footer-heading")?.textContent, "Writing");
  assert.equal(nav.querySelector('[data-footer-group="work"]')?.querySelector(".site-footer-heading")?.textContent, "Work & Apps");
  assert.equal(nav.querySelector('[data-footer-group="about"]')?.querySelector(".site-footer-heading")?.textContent, "About");
  assert.match(shellCss, /\.site-footer-heading\s*\{[^}]*text-transform:\s*uppercase;/);
  assert.match(shellCss, /\.site-footer-links a\s*\{[^}]*min-height:\s*44px;/);
  const narrowFooter = shellCss.slice(shellCss.indexOf("@media (max-width: 50rem)"));
  assert.match(narrowFooter, /\.site-footer-links a\s*\{[^}]*display:\s*inline-flex;/);
  assert.match(narrowFooter, /\.site-footer-links a\s*\{[^}]*min-height:\s*44px;/);
  assert.doesNotMatch(shellCss, /site-footer-sep/);
  assert.equal(shellCss.includes("1280px"), false);
  assert.equal(nav.querySelector('a[aria-current="page"]')?.getAttribute("href"), "/");
  assert.deepEqual(
    [...footer.querySelectorAll(".site-footer-contact a")].map((link) => [link.textContent, link.getAttribute("href")]),
    [
      ["spencer.nicol@gmail.com", "mailto:spencer.nicol@gmail.com"],
      ["linkedin.com/in/snicol21", "https://www.linkedin.com/in/snicol21"],
      ["github.com/snicol21", "https://github.com/snicol21"],
    ],
  );
  assert.equal(footer.textContent?.includes("x.com") || footer.textContent?.includes("SpenceNicol"), false);
  assert.equal(screen.getByText("© 2026 Spencer Nicol").textContent, "© 2026 Spencer Nicol");
  assert.match(shellCss, /\.site-footer\s*\{[^}]*border-top:\s*1px solid var\(--border\);/);
  assert.match(shellCss, /\.site-footer\s*\{[^}]*color:\s*var\(--muted-foreground\);/);
  cleanup();

  render(<SiteShell activeSection="home" pathname="/" session={{ kind: "known", signedIn: true }}>{null}</SiteShell>);
  const signedInNav = screen.getByRole("navigation", { name: "Footer" });
  assert.deepEqual(footerLinks(signedInNav), menuLinks());
  assert.deepEqual(footerLinks(signedInNav), publicFooterLinks);
  for (const [text] of footerLinks(signedInNav)) {
    assert.equal(text?.includes(" / "), false, text ?? "");
  }
  const signedInFooter = signedInNav.innerHTML;
  for (const token of [
    'href="/login"',
    'href="/notes"',
    'href="/journal"',
    'href="/cms"',
    'href="/admin"',
    "Sign in",
    "CMS",
    "Admin",
    "Sign out",
  ]) {
    assert.equal(signedInFooter.includes(token), false, token);
  }
  assert.deepEqual(
    [...signedInNav.querySelectorAll(".site-footer-heading")].map((heading) => heading.textContent),
    ["Writing", "Work & Apps", "About"],
  );
  assert.equal(signedInNav.querySelector(".site-footer-sep"), null);
  const signedInMenu = document.querySelector(".site-shell-menu");
  assert.ok(signedInMenu instanceof HTMLElement);
  assert.equal(signedInMenu.querySelector("details.site-shell-menu-account > summary")?.textContent, "Account");
  assert.equal(signedInMenu.querySelector("details.site-shell-menu-account")?.hasAttribute("open"), false);
  assert.deepEqual(
    [...signedInMenu.querySelectorAll("a, button")].map((node) => node.textContent),
    ["Home", "Blog", "Today I Learned", "Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose", "About", "Now", "Uses", "Resume", "Notes", "Journal", "Admin", "Security", "CMS", "Sign out"],
  );
  cleanup();
});

test("fine pointer hover fills the inactive lamp in the active slot", () => {
  assert.match(shellCss, /\.site-shell-route-lamp\s*\{[^}]*background:\s*var\(--muted-foreground\);/);
  assert.match(shellCss, /\.site-shell-route-lamp\s*\{[^}]*opacity:\s*0;/);
  assert.match(
    shellCss,
    /\.site-shell-route\[data-active="true"\] \.site-shell-route-lamp\s*\{[^}]*background:\s*var\(--brand-pop\);[^}]*opacity:\s*1;/,
  );

  const hoverAt = shellCss.indexOf("@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  assert.ok(hoverAt > 0);
  const hoverBlock = shellCss.slice(hoverAt);
  const lampHover = hoverBlock.slice(hoverBlock.indexOf(".site-shell-route:not([data-active=\"true\"]):hover .site-shell-route-lamp"));
  const lampRule = lampHover.slice(0, lampHover.indexOf("}"));
  assert.match(lampRule, /opacity:\s*1;/);
  assert.match(lampRule, /transition-duration:\s*var\(--snicol-duration-color-enter\);/);
  assert.match(lampRule, /transition-timing-function:\s*var\(--snicol-ease-out\);/);
  assert.doesNotMatch(lampRule, /transform/);

  const resting = motionCss.slice(motionCss.indexOf(".site-shell-route-lamp {"), motionCss.indexOf("@media (hover: hover)"));
  assert.match(resting, /transition-duration:\s*var\(--snicol-duration-color-exit\);/);
  assert.match(resting, /transition-timing-function:\s*var\(--snicol-ease-out\);/);

  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.site-shell-route-lamp\s*\{[^}]*transition:\s*none;/);
  assert.doesNotMatch(reduced, /scale\(0\.6\)/);
});

test("the bar is sticky and the inline links hide below 50rem", () => {
  const bar = shellCss.slice(shellCss.indexOf(".site-shell-bar {"), shellCss.indexOf(".site-shell-wordmark"));
  assert.match(bar, /position:\s*sticky;/);
  assert.match(bar, /top:\s*0;/);
  assert.match(bar, /background:\s*transparent;/);
  assert.match(shellCss, /\.site-shell-sentinel\s*\{[^}]*height:\s*1px;/);
  const resting = bar.slice(bar.indexOf(".site-shell-bar {"), bar.indexOf(".site-shell-bar:not"));
  assert.match(resting, /background:\s*transparent;/);
  assert.doesNotMatch(resting, /backdrop-filter|box-shadow|color-mix/);
  assert.doesNotMatch(bar, /--snicol-wordmark-accent:\s*var\(--site-shell-sky-ink\)/);
  assert.doesNotMatch(shellCss, /--snicol-bar-frost/);
  assert.doesNotMatch(shellCss, /\.site-shell-bar::before/);
  const scrolledBar = shellCss.match(/\.site-shell-bar\[data-scrolled="true"\]\s*\{[^}]*\}/)?.[0] ?? "";
  assert.match(scrolledBar, /border:\s*0;/);
  assert.match(scrolledBar, /outline:\s*none;/);
  assert.match(scrolledBar, /box-shadow:\s*none;/);
  assert.doesNotMatch(scrolledBar, /backdrop-filter|background:\s*color-mix/);
  const frost = shellCss.slice(shellCss.indexOf(".site-shell-frost {"), shellCss.indexOf(".site-shell-bar[data-scrolled=\"true\"] + .site-shell-frost"));
  assert.match(frost, /opacity:\s*0;/);
  assert.match(frost, /background:\s*color-mix\(in srgb, var\(--background\) var\(--snicol-bar-alpha\), transparent\);/);
  assert.match(frost, /-webkit-backdrop-filter:\s*blur\(var\(--snicol-bar-blur\)\) saturate\(var\(--snicol-bar-saturate\)\);/);
  assert.match(frost, /backdrop-filter:\s*blur\(var\(--snicol-bar-blur\)\) saturate\(var\(--snicol-bar-saturate\)\);/);
  assert.match(shellCss, /\.site-shell-bar\[data-scrolled="true"\] \+ \.site-shell-frost\s*\{[^}]*opacity:\s*1;/);
  const scrolled = bar.slice(bar.indexOf(".site-shell-bar::after"), bar.indexOf("@supports not"));
  assert.match(scrolled, /border:\s*0;/);
  assert.match(scrolled, /outline:\s*none;/);
  assert.match(scrolled, /box-shadow:\s*none;/);
  assert.doesNotMatch(scrolled, /snicol-bar-sheen|box-shadow:\s*inset|mask-image/);
  assert.match(scrolled, /\.site-shell-bar::after\s*\{[^}]*top:\s*100%;/);
  assert.match(scrolled, /\.site-shell-bar::after\s*\{[^}]*block-size:\s*var\(--snicol-space-6\);/);
  assert.match(scrolled, /\.site-shell-bar::after\s*\{[^}]*opacity:\s*0;/);
  assert.match(scrolled, /\.site-shell-bar::after\s*\{[^}]*pointer-events:\s*none;/);
  assert.match(
    scrolled,
    /\.site-shell-bar\[data-scrolled="true"\]::after\s*\{[^}]*background:\s*linear-gradient\(\s*to bottom,\s*color-mix\(in srgb, var\(--background\) var\(--snicol-bar-alpha\), transparent\),\s*transparent\s*\);/,
  );
  assert.match(scrolled, /\.site-shell-bar\[data-scrolled="true"\]::after\s*\{[^}]*backdrop-filter:\s*none;/);
  assert.match(shellCss, /block-size:\s*var\(--snicol-bar-height\);/);
  assert.match(tokenCss, /--snicol-bar-height:\s*4rem;/);
  assert.match(bar, /@supports not \(\(-webkit-backdrop-filter: blur\(1px\)\) or \(backdrop-filter: blur\(1px\)\)\)/);
  assert.match(
    bar,
    /@supports not \(\(-webkit-backdrop-filter: blur\(1px\)\) or \(backdrop-filter: blur\(1px\)\)\)\s*\{\s*\.site-shell-frost\s*\{[^}]*color-mix\(in srgb, var\(--background\) 92%, transparent\)/,
  );
  assert.doesNotMatch(shellCss, /74%/);
  const lightTokens = tokenCss.slice(0, tokenCss.indexOf("@media screen {"));
  const lightAlpha = Number(lightTokens.match(/--snicol-bar-alpha:\s*(\d+)%;/)?.[1]);
  const darkAlphas = [...tokenCss.matchAll(/--snicol-bar-alpha:\s*(\d+)%;/g)].slice(1).map((match) => Number(match[1]));
  assert.equal(lightAlpha, 92);
  assert.deepEqual(darkAlphas, [78, 78]);
  assert.ok(lightAlpha >= 90 && lightAlpha <= 94);
  for (const darkAlpha of darkAlphas) {
    assert.ok(darkAlpha >= 74);
  }
  assert.match(lightTokens, /--snicol-bar-blur:\s*28px;/);
  assert.match(lightTokens, /--snicol-bar-saturate:\s*1\.8;/);
  assert.equal(tokenCss.match(/--snicol-bar-saturate:\s*1\.2;/g)?.length, 2);
  assert.doesNotMatch(lightTokens, /--snicol-bar-saturate:\s*1\.2;/);
  assert.match(lightTokens, /--snicol-bar-sheen:\s*rgb\(255 255 255 \/ 0\.7\);/);
  assert.equal(tokenCss.match(/--snicol-bar-sheen:\s*rgb\(255 255 255 \/ 0\.34\);/g)?.length, 2);
  assert.equal(tokenCss.match(/--snicol-bar-blur:/g)?.length, 1);
  const fade = motionCss.slice(motionCss.indexOf('.site-shell-bar[data-frost-ready="true"]'), motionCss.indexOf("html:active-view-transition"));
  assert.match(fade, /\.site-shell-bar\[data-frost-ready="true"\] \+ \.site-shell-frost\s*\{[^}]*transition-property:\s*opacity;/);
  assert.match(fade, /transition-duration:\s*var\(--snicol-duration-enter\);/);
  assert.match(fade, /transition-timing-function:\s*var\(--snicol-ease-out\);/);
  assert.doesNotMatch(fade, /backdrop-filter|background-color|border|box-shadow|outline/);
  assert.match(motionCss, /html:active-view-transition \.site-shell-frost,/);
  assert.match(motionCss, /html:active-view-transition \.site-shell-bar\s*\{[^}]*transition:\s*none;/);
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.site-shell-bar\[data-frost-ready="true"\] \+ \.site-shell-frost\s*\{[^}]*transition:\s*none;/);
  assert.doesNotMatch(reduced, /\.site-shell-bar::before|\.site-backdrop/);
  assert.match(shellCss, /@media \(max-width: 50rem\)[\s\S]*\.site-shell-nav\s*\{[^}]*display:\s*none;/);
  const narrow = shellCss.slice(shellCss.indexOf("@media (max-width: 50rem)"));
  assert.doesNotMatch(narrow, /\.site-shell-menu-button\s*\{[^}]*display:\s*none/);
  assert.match(shellCss, /\.site-shell-account-button\s*\{[^}]*height:\s*2\.75rem;/);
  assert.doesNotMatch(motionCss, /site-shell-account/);
});

test("the bar arms its fade on the second frame after the first scroll state", async () => {
  const shellSource = readFileSync(new URL("./site-shell.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(shellSource, /offsetWidth/);
  assert.match(shellSource, /new IntersectionObserver/);
  assert.match(shellSource, /if \(!observer\) window\.addEventListener\("scroll"/);
  assert.equal(shellSource.match(/dataset\.scrolled\s*=/g)?.length, 2);
  assert.doesNotMatch(shellSource, /disarmThemeFade|MutationObserver/);
  assert.match(
    shellSource,
    /armFrame = requestAnimationFrame\(\(\) => \{\s*bar\.dataset\.frostReady = "true";/,
  );

  render(<SiteShell activeSection="home">{null}</SiteShell>);
  const bar = document.querySelector(".site-shell-bar");
  assert.ok(bar instanceof HTMLElement);
  const frost = bar.nextElementSibling;
  assert.ok(frost instanceof HTMLElement);
  assert.equal(frost.className, "site-shell-frost");
  assert.equal(frost.getAttribute("aria-hidden"), "true");
  assert.equal(document.querySelector(".site-shell-bar + .site-shell-frost"), frost);
  assert.equal(bar.getAttribute("data-scrolled"), "false");
  assert.equal(bar.getAttribute("data-frost-ready"), null);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  assert.equal(bar.getAttribute("data-frost-ready"), "true");
  cleanup();
});

test("the menu lists public routes, keeps Sign in last, and hides private links", async () => {
  const user = userEvent.setup();
  render(<SiteShell activeSection="home">{null}</SiteShell>);
  const button = screen.getByRole("button", { name: "Open menu" });
  assert.equal(button.getAttribute("aria-expanded"), "false");
  const menuId = button.getAttribute("aria-controls");
  assert.ok(menuId);
  const closedMenu = document.getElementById(menuId);
  assert.ok(closedMenu instanceof HTMLElement);
  assert.equal(closedMenu.getAttribute("aria-label"), "Site menu");
  assert.equal(screen.queryByRole("navigation", { name: "Site menu" }), null);
  assertSignedOutMenu(closedMenu);
  assertNoAccount();

  const headingRule = shellCss.slice(shellCss.indexOf(".site-shell-menu-heading {"), shellCss.indexOf(".site-shell-menu-group + .site-shell-menu-group {"));
  assert.match(headingRule, /color:\s*var\(--muted-foreground\);/);
  assert.match(headingRule, /font-size:\s*11px;/);
  assert.match(headingRule, /font-weight:\s*var\(--snicol-font-weight-semibold\);/);
  assert.match(headingRule, /letter-spacing:\s*0\.08em;/);
  assert.match(headingRule, /line-height:\s*16px;/);
  assert.match(headingRule, /text-transform:\s*uppercase;/);
  assert.doesNotMatch(headingRule, /brand-pop|section-label|:hover/);
  assert.doesNotMatch(shellCss, /\.site-shell-menu-heading:hover/);
  const dividerRule = shellCss.slice(
    shellCss.indexOf(".site-shell-menu-group + .site-shell-menu-group {"),
    shellCss.indexOf(".site-shell-menu ul {"),
  );
  assert.doesNotMatch(dividerRule, /site-shell-menu-sign-in/);
  assert.match(dividerRule, /margin-top:\s*var\(--snicol-space-3\);/);
  assert.match(dividerRule, /padding-top:\s*var\(--snicol-space-2\);/);
  assert.match(dividerRule, /border-top:\s*1px solid var\(--border\);/);
  assert.equal(shellCss.includes("site-shell-menu-sign-in"), false);
  assert.match(shellCss, /\.site-shell-menu-group\s*\{[^}]*gap:\s*var\(--snicol-space-1\);/);
  assert.match(
    shellCss,
    /\.site-shell-menu\s*\{[^}]*max-height:\s*calc\(100dvh - var\(--snicol-bar-height\) - var\(--snicol-space-4\)\);/,
  );
  assert.match(shellCss, /\.site-shell-menu\s*\{[^}]*overflow-y:\s*auto;/);
  assert.match(shellCss, /\.site-shell-menu\s*\{[^}]*overscroll-behavior:\s*contain;/);
  assert.match(shellCss, /\.site-shell-menu\s*\{[^}]*padding:\s*var\(--snicol-space-2\);/);
  assert.match(shellCss, /\.site-shell-menu\s*\{[^}]*border-radius:\s*var\(--snicol-radius-md\);/);
  assert.match(shellCss, /\.site-shell-menu\s*\{[^}]*background:\s*var\(--popover\);/);
  assert.match(shellCss, /\.site-shell-menu a,\s*\.site-shell-menu button\s*\{[^}]*min-height:\s*2\.75rem;/);
  assert.match(shellCss, /\.site-shell-menu a,\s*\.site-shell-menu button\s*\{[^}]*padding:\s*var\(--snicol-space-2\) var\(--snicol-space-3\);/);
  assert.match(shellCss, /\.site-shell-menu a,\s*\.site-shell-menu button\s*\{[^}]*font-size:\s*var\(--snicol-text-sm\);/);
  assert.match(
    shellCss,
    /\.site-shell-menu a,\s*\.site-shell-menu button\s*\{[^}]*line-height:\s*var\(--snicol-line-height-normal\);/,
  );

  await user.click(button);
  const menu = screen.getByRole("navigation", { name: "Site menu" });
  assert.equal(button.getAttribute("aria-expanded"), "true");
  assert.equal(button.getAttribute("aria-label"), "Close menu");
  assert.equal(menu.id, menuId);
  assert.equal(document.activeElement, menu.querySelector("a"));
  assert.equal(document.activeElement?.textContent, "Home");
  assert.equal(menu.querySelector('a[href="/"]')?.textContent, "Home");
  assertSignedOutMenu(menu);
  cleanup();

  render(<SiteShell activeSection="home" pathname="/">{null}</SiteShell>);
  const homeMenu = document.querySelector(".site-shell-menu");
  assert.ok(homeMenu instanceof HTMLElement);
  assert.equal(homeMenu.querySelector('a[href="/"]')?.getAttribute("aria-current"), "page");
  cleanup();

  render(<SiteShell pathname="/about">{null}</SiteShell>);
  const aboutMenu = document.querySelector(".site-shell-menu");
  assert.ok(aboutMenu instanceof HTMLElement);
  assert.equal(aboutMenu.querySelector('a[href="/about"]')?.getAttribute("aria-current"), "page");
  assert.equal(aboutMenu.querySelector('a[href="/"]')?.getAttribute("aria-current"), null);
  cleanup();

  render(<SiteShell pathname="/login">{null}</SiteShell>);
  const loginMenu = document.querySelector(".site-shell-menu");
  assert.ok(loginMenu instanceof HTMLElement);
  assert.equal(loginMenu.querySelector('a[href="/login"]')?.getAttribute("aria-current"), "page");
  cleanup();
});

test("Escape closes the menu and returns focus, and outside click or route change closes it", async () => {
  const user = userEvent.setup();
  render(
    <SiteShell activeSection="work">
      <button type="button">Outside</button>
    </SiteShell>,
  );
  const button = screen.getByRole("button", { name: "Open menu" });
  await user.click(button);
  const menu = screen.getByRole("navigation", { name: "Site menu" });
  const links = [...menu.querySelectorAll("a")];
  const first = links[0];
  const second = links[1];
  const last = links[links.length - 1];
  assert.ok(first instanceof HTMLElement && second instanceof HTMLElement && last instanceof HTMLElement);
  assert.equal(document.activeElement, first);

  function pressTab(shiftKey = false) {
    document.activeElement?.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true, shiftKey }),
    );
  }

  second.focus();
  pressTab();
  assert.equal(document.activeElement, second);
  last.focus();
  pressTab();
  assert.equal(document.activeElement, first);
  pressTab(true);
  assert.equal(document.activeElement, last);

  await user.keyboard("{Escape}");
  assert.equal(screen.queryByRole("navigation", { name: "Site menu" }), null);
  assert.equal(document.activeElement, screen.getByRole("button", { name: "Open menu" }));

  await user.click(screen.getByRole("button", { name: "Open menu" }));
  await user.click(screen.getByRole("button", { name: "Outside" }));
  assert.equal(screen.queryByRole("navigation", { name: "Site menu" }), null);

  await user.click(screen.getByRole("button", { name: "Open menu" }));
  act(() => {
    window.dispatchEvent(new window.Event("popstate"));
  });
  assert.equal(screen.queryByRole("navigation", { name: "Site menu" }), null);

  await user.click(screen.getByRole("button", { name: "Open menu" }));
  const openMenu = screen.getByRole("navigation", { name: "Site menu" });
  const now = [...openMenu.querySelectorAll("a")].find((link) => link.textContent === "Now");
  assert.ok(now instanceof HTMLElement);
  now.addEventListener("click", (event) => event.preventDefault());
  await user.click(now);
  assert.equal(screen.queryByRole("navigation", { name: "Site menu" }), null);
  cleanup();
});

test("a known signed-in session shows Account, CMS, and Sign out", async () => {
  const user = userEvent.setup();
  let fetched = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetched = true;
    throw new Error("Home already knows the session");
  }) as typeof fetch;

  try {
    render(<SiteShell session={{ kind: "known", signedIn: true }} pathname="/cms/collections/posts">{null}</SiteShell>);
    assertSignedInAccount();
    const theme = screen.getByRole("button", { name: /theme/i });
    assert.equal(theme.classList.contains("site-shell-icon-button"), true);
    const closed = document.querySelector(".site-shell-menu");
    assert.ok(closed instanceof HTMLElement);
    assert.equal(closed.querySelector(".site-shell-menu-sign-in"), null);
    assert.equal(closed.querySelector('a[href="/login"]'), null);
    assert.deepEqual(menuGroups(closed), [
      { label: "Writing", items: ["Blog", "Today I Learned"] },
      { label: "Work & Apps", items: ["Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose"] },
      { label: "About", items: ["About", "Now", "Uses", "Resume"] },
      { label: "Account", items: ["Notes", "Journal", "Admin", "Security", "CMS", "Sign out"] },
    ]);
    assert.equal(closed.querySelector('a[href="/cms"]')?.getAttribute("aria-current"), "page");

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("navigation", { name: "Site menu" });
    assert.equal(document.activeElement?.textContent, "Home");
    const accountSummary = menu.querySelector("details.site-shell-menu-account > summary");
    assert.ok(accountSummary instanceof HTMLElement);
    await user.click(accountSummary);
    const focusable = [...menu.querySelectorAll("a, button")];
    assert.deepEqual(
      focusable.map((node) => node.textContent),
      ["Home", "Blog", "Today I Learned", "Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose", "About", "Now", "Uses", "Resume", "Notes", "Journal", "Admin", "Security", "CMS", "Sign out"],
    );
    const signOut = screen.getByRole("button", { name: "Sign out" }).closest("form");
    assert.equal(signOut?.getAttribute("action"), "/logout");
    assert.equal(signOut?.getAttribute("method"), "post");
    assert.equal(signOut?.closest('[role="group"]')?.getAttribute("aria-labelledby")?.endsWith("-account"), true);
    const focusableText = [...menu.querySelectorAll("a, button")].map((node) => node.textContent);
    assert.equal(focusableText.at(-1), "Sign out");
    assert.equal(focusableText.at(-2), "CMS");
    assert.equal(menu.querySelector('a[href="/login"]'), null);
    assert.equal(fetched, false);

    const last = focusable[focusable.length - 1];
    const first = focusable[0];
    assert.ok(last instanceof HTMLElement && first instanceof HTMLElement);
    last.focus();
    document.activeElement?.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }),
    );
    assert.equal(document.activeElement, first);
  } finally {
    globalThis.fetch = originalFetch;
    cleanup();
  }
});

test("the signed-in Account menu sits between theme and the site menu", async () => {
  const user = userEvent.setup();
  render(<SiteShell session={{ kind: "known", signedIn: true }} pathname="/">{null}</SiteShell>);
  const tools = document.querySelector(".site-shell-tools");
  assert.ok(tools instanceof HTMLElement);
  const command = tools.querySelector(".site-shell-command-button");
  const theme = tools.querySelector(".site-shell-theme-toggle");
  const account = tools.querySelector(".site-shell-account");
  const menuButton = tools.querySelector(".site-shell-menu-button");
  assert.ok(command instanceof HTMLElement && theme instanceof HTMLElement);
  assert.ok(account instanceof HTMLElement && menuButton instanceof HTMLElement);
  assert.equal(command.nextElementSibling, theme);
  assert.equal(theme.nextElementSibling, account);
  assert.equal(account.nextElementSibling, menuButton);
  const trigger = screen.getByRole("button", { name: "Account menu" });
  await user.click(trigger);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  const menu = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
  assert.ok(menu instanceof HTMLElement);
  assert.equal(menu.hidden, false);
  assert.equal(document.activeElement?.textContent, "Notes");
  await user.keyboard("{Escape}");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, trigger);
  await user.click(trigger);
  await user.click(document.body);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.match(shellCss, /\.site-shell-account-button\s*\{[^}]*width:\s*2\.75rem;/);
  assert.match(shellCss, /\.site-shell-account-button\s*\{[^}]*height:\s*2\.75rem;/);
  assert.match(shellCss, /\.site-shell-account-menu\s*\{[^}]*min-width:\s*13rem;/);
  assert.match(shellCss, /\.site-shell-account-menu\s*\{[^}]*max-width:\s*calc\(100vw - 2 \* var\(--site-frame-pad\)\);/);
  assert.match(shellCss, /\.site-shell-account-menu a,\s*\.site-shell-account-menu button\s*\{[^}]*min-height:\s*2\.75rem;/);
  cleanup();
});

test("discovering a session leaves the public bar until the endpoint says signed in", async () => {
  const user = userEvent.setup();
  const calls: Array<{ url: string; credentials: RequestCredentials | undefined; cache: RequestCache | undefined }> = [];
  const originalFetch = globalThis.fetch;
  let respond: (response: Response) => void = () => {};
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, credentials: init?.credentials, cache: init?.cache });
    return new Promise<Response>((resolve) => {
      respond = resolve;
    });
  }) as typeof fetch;

  try {
    render(<SiteShell session={{ kind: "discover" }}>{null}</SiteShell>);
    assertNoAccount();
    assert.equal(document.querySelector('.site-footer a[href="/notes"]'), null);
    assert.equal(document.querySelector('.site-footer a[href="/journal"]'), null);
    assert.equal(document.querySelector('.site-footer a[href="/cms"]'), null);
    assert.equal(document.querySelector('.site-footer a[href="/admin"]'), null);
    assert.deepEqual(
      [...document.querySelectorAll(".site-footer-heading")].map((heading) => heading.textContent),
      ["Writing", "Work & Apps", "About"],
    );
    assert.equal(document.querySelector('.site-footer a[href="/login"]'), null);
    assert.deepEqual(
      [...document.querySelectorAll(".site-footer-links a")].map((link) => [link.textContent, link.getAttribute("href")]),
      [
        ["Blog", "/blog"],
        ["Today I Learned", "/til"],
        ["Portfolio", "/portfolio"],
        ["Design", "/design"],
        ["CLI", "/cli"],
        ["Kindoo↗", "https://kindoo.snicol.com"],
        ["Family Story↗", "https://family.snicol.com"],
        ["Leisel Rose↗", "https://leiselrose.com"],
        ["Home", "/"],
        ["About", "/about"],
        ["Now", "/now"],
        ["Uses", "/uses"],
        ["Resume", "/resume"],
      ],
    );
    const before = document.querySelector(".site-shell-menu");
    assert.ok(before instanceof HTMLElement);
    assertSignedOutMenu(before);
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const signedOutMenu = screen.getByRole("navigation", { name: "Site menu" });
    assert.equal(signedOutMenu.querySelector('a[href="/login"]')?.getAttribute("href"), "/login");
    assert.equal(screen.queryByRole("button", { name: "Sign out" }), null);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, "/api/session");
    assert.equal(calls[0]?.credentials, "same-origin");
    assert.equal(calls[0]?.cache, "no-store");

    await act(async () => {
      respond(Response.json({ signedIn: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    assertSignedInAccount();
    const menu = screen.getByRole("navigation", { name: "Site menu" });
    assert.deepEqual(menuGroups(menu).map((group) => group.label), ["Writing", "Work & Apps", "About", "Account"]);
    assert.deepEqual(menuGroups(menu).find((group) => group.label === "Account")?.items, ["Notes", "Journal", "Admin", "Security", "CMS", "Sign out"]);
    const discovered = [...menu.querySelectorAll("a, button")].map((node) => node.textContent);
    assert.equal(discovered.at(-1), "Sign out");
    assert.equal(discovered.at(-2), "CMS");
    assert.equal(menu.querySelector('a[href="/login"]'), null);
    const accountSummary = menu.querySelector("details.site-shell-menu-account > summary");
    assert.ok(accountSummary instanceof HTMLElement);
    await user.click(accountSummary);
    const signOut = screen.getByRole("button", { name: "Sign out" }).closest("form");
    assert.equal(signOut?.getAttribute("action"), "/logout");
    assert.equal(signOut?.getAttribute("method"), "post");
    assert.deepEqual(
      [...document.querySelectorAll(".site-footer-links a")].map((link) => [link.textContent, link.getAttribute("href")]),
      [
        ["Blog", "/blog"],
        ["Today I Learned", "/til"],
        ["Portfolio", "/portfolio"],
        ["Design", "/design"],
        ["CLI", "/cli"],
        ["Kindoo↗", "https://kindoo.snicol.com"],
        ["Family Story↗", "https://family.snicol.com"],
        ["Leisel Rose↗", "https://leiselrose.com"],
        ["Home", "/"],
        ["About", "/about"],
        ["Now", "/now"],
        ["Uses", "/uses"],
        ["Resume", "/resume"],
      ],
    );
    assert.equal(document.querySelector('.site-footer a[href="/login"]'), null);
    assert.equal(document.querySelector('.site-footer a[href="/admin"]'), null);
    assert.equal(document.querySelector('.site-footer a[href="/notes"]'), null);
  } finally {
    globalThis.fetch = originalFetch;
    cleanup();
  }
});

test("the backdrop is decorative on the shell and the wordmark name stays put", () => {
  render(
    <SiteShell activeSection="home">
      <p>Page body</p>
    </SiteShell>,
  );
  const backdrop = document.querySelector(".site-backdrop");
  assert.ok(backdrop instanceof HTMLElement);
  assert.equal(backdrop.getAttribute("aria-hidden"), "true");
  assert.equal(backdrop.querySelector("[data-concept]"), null);
  assert.equal(backdrop.querySelector("[data-edge='top']"), backdrop.querySelector(".site-backdrop-edge"));
  assert.equal(backdrop.querySelector("img"), null);
  assert.equal(document.querySelector(".site-backdrop-divider"), null);
  const wordmark = screen.getByRole("link", { name: "snicol.com, home" });
  assert.equal(wordmark.textContent, "snicol.com");
  const play = wordmark.querySelector(".site-shell-wordmark-play");
  assert.equal(play?.getAttribute("aria-hidden"), "true");
  assert.equal(play?.textContent, "");
  const backdropCss = readFileSync(new URL("../styles/backdrop.css", import.meta.url), "utf8");
  assert.match(
    backdropCss,
    /\.site-backdrop,\s*\.site-backdrop-ground,\s*\.site-backdrop-divider\s*\{[^}]*pointer-events:\s*none;/,
  );
  assert.doesNotMatch(backdropCss, /:hover|cursor:/);
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /html\[data-wordmark-play\] \.site-shell-wordmark-play[\s\S]*display:\s*none;/);
  assert.match(reduced, /html\[data-wordmark-play\] \.site-shell-wordmark \.site-shell-mark\s*\{[^}]*opacity:\s*1;/);
  assert.match(backdropCss, /--sky-top:\s*color-mix\(in srgb, var\(--brand-sun\) 42%/);
  assert.match(backdropCss, /\.site-backdrop-edge\[data-edge="top"\]\s*\{[^}]*height:\s*var\(--snicol-scene-height\);/);
  assert.doesNotMatch(backdropCss, /height:\s*13\.75rem/);
  assert.match(tokenCss, /--snicol-scene-height:\s*13\.75rem;/);
  assert.doesNotMatch(motionCss, /750ms/);
  assert.doesNotMatch(motionCss, /--sky-top/);
  assert.doesNotMatch(reduced, /\.site-backdrop-edge\[data-edge="top"\]/);
  assert.doesNotMatch(backdropCss, /@property/);
  assert.doesNotMatch(motionCss, /site-backdrop-divider/);
  cleanup();
});

test("the divider reuses the ground ridges and reserves the height token", () => {
  const backdropCss = readFileSync(new URL("../styles/backdrop.css", import.meta.url), "utf8");
  render(<SiteBackdrop place="ground" />);
  const ground = [...document.querySelectorAll(".site-backdrop-ground path")].map((path) => path.getAttribute("d"));
  cleanup();
  render(<SiteBackdrop place="divider" />);
  const svg = document.querySelector(".site-backdrop-divider svg");
  assert.equal(svg?.tagName.toLowerCase(), "svg");
  assert.equal(svg.getAttribute("aria-hidden"), "true");
  assert.equal(svg.getAttribute("focusable"), "false");
  assert.equal(svg.getAttribute("preserveAspectRatio"), "none");
  assert.equal(svg.getAttribute("viewBox"), "0 0 1200 180");
  const paths = [...svg.querySelectorAll("path")];
  assert.equal(paths.length, 4);
  assert.deepEqual(
    paths.slice(0, 3).map((path) => path.getAttribute("d")),
    ground,
  );
  assert.deepEqual(
    paths.map((path) => path.getAttribute("class")),
    ["site-backdrop-far", "site-backdrop-mid", "site-backdrop-near", "site-backdrop-cutout"],
  );
  assert.equal(document.querySelector(".site-backdrop-divider")?.getAttribute("aria-hidden"), "true");
  assert.match(backdropCss, /\.site-backdrop-divider-slot\s*\{[^}]*height:\s*var\(--snicol-hero-divider-height\);/);
  assert.match(backdropCss, /\.site-backdrop-divider\s*\{[^}]*height:\s*var\(--snicol-hero-divider-height\);/);
  assert.match(backdropCss, /\.site-backdrop-cutout\s*\{[^}]*fill:\s*var\(--background\);/);
  assert.doesNotMatch(backdropCss, /100vw/);
  assert.match(backdropCss, /\.site-backdrop-divider,\s*\.site-backdrop-divider \*\s*\{[^}]*transition:\s*none;/);
  assert.match(tokenCss, /--snicol-hero-divider-height:\s*4rem;/);
  assert.match(tokenCss, /@media \(min-width: 80rem\)\s*\{\s*:root\s*\{\s*--snicol-hero-divider-height:\s*6rem;\s*\}/);
  const dividerRule = tokenCss.slice(tokenCss.indexOf("--snicol-hero-divider-height"));
  assert.equal(dividerRule.match(/--snicol-hero-divider-height:/g)?.length, 2);
  cleanup();
});

test("the wordmark intro stays lowercase, then shows snicol.com, and reduced motion stays on the final mark", () => {
  const play = motionCss.slice(
    motionCss.indexOf("html[data-wordmark-play] .site-shell-wordmark"),
    motionCss.indexOf("@media (prefers-reduced-motion: reduce)"),
  );
  assert.match(play, /position:\s*absolute/);
  assert.match(play, /--wordmark-ease:\s*cubic-bezier\(0\.45,\s*0\.05,\s*0\.55,\s*0\.95\)/);
  assert.match(play, /--wordmark-hold:\s*600ms/);
  assert.match(play, /--wordmark-step:\s*80ms/);
  assert.match(play, /--wordmark-fade:\s*80ms/);
  assert.match(play, /--wordmark-close:\s*270ms/);
  assert.match(play, /--wordmark-count:\s*6;/);
  assert.match(
    play,
    /--wordmark-collapse:\s*calc\(\(var\(--wordmark-count\) - 1\) \* var\(--wordmark-step\) \+ var\(--wordmark-fade\) \+ var\(--wordmark-close\)\);/,
  );
  assert.match(play, /--wordmark-com:\s*150ms/);
  const hold = Number(play.match(/--wordmark-hold:\s*(\d+)ms/)?.[1]);
  assert.ok(hold >= 500 && hold <= 700, `hold ${hold}ms is outside about 0.6s`);
  assert.equal(
    play.includes('html[data-wordmark-go] .site-shell-wordmark-play [data-motion="slide"]'),
    false,
  );
  assert.match(
    play,
    /transition:\s*opacity var\(--wordmark-fade\) var\(--wordmark-ease\) calc\(var\(--wordmark-hold\) \+ var\(--leave-i\) \* var\(--wordmark-step\)\);/,
  );
  assert.match(
    play,
    /transition:\s*opacity var\(--wordmark-com\) var\(--wordmark-ease\) calc\(var\(--wordmark-hold\) \+ var\(--wordmark-collapse\)\);/,
  );
  for (let index = 0; index < 6; index += 1) {
    assert.match(play, new RegExp(String.raw`\[data-i="${index}"\]\s*\{\s*--leave-i:\s*${index};`));
  }
  const comGo = play.slice(play.indexOf("html[data-wordmark-go] .site-shell-wordmark .site-shell-mark .site-shell-wordmark-com"));
  const comGoBlock = comGo.slice(0, comGo.indexOf("}"));
  assert.match(comGoBlock, /transform:\s*none;/);
  assert.doesNotMatch(comGoBlock, /translate|scale|0\.08em|position:\s*absolute/);
  assert.doesNotMatch(play, /site-shell-wordmark-com-play/);
  assert.doesNotMatch(play, /max-width|letter-spacing|@keyframes|margin|padding|width:\s*0|infinite/);
  assert.doesNotMatch(play, /data-case|120ms|420ms|540ms|680ms/);
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /html\[data-wordmark-play\] \.site-shell-wordmark-play[\s\S]*display:\s*none;/);
  assert.match(reduced, /html\[data-wordmark-play\] \.site-shell-wordmark-play[\s\S]*animation:\s*none;/);
  assert.match(reduced, /html\[data-wordmark-play\] \.site-shell-wordmark-play[\s\S]*transition:\s*none;/);
  assert.match(reduced, /html\[data-wordmark-play\] \.site-shell-wordmark \.site-shell-mark\s*\{[^}]*opacity:\s*1;/);
  assert.doesNotMatch(motionCss, /html\[data-wordmark-play\] \.site-shell-mark \.site-shell-wordmark-s/);
  assert.doesNotMatch(motionCss, /html\[data-wordmark-go\] \.site-shell-mark \.site-shell-wordmark-com/);

  render(
    <SiteShell activeSection="home">
      <p>Page body</p>
    </SiteShell>,
  );
  const wordmark = screen.getByRole("link", { name: "snicol.com, home" });
  const mark = wordmark.querySelector(".site-shell-mark");
  const bar = wordmark.closest(".site-shell-bar");
  const intro = wordmark.querySelector(".site-shell-wordmark-play");
  assert.ok(mark instanceof HTMLElement);
  assert.equal(mark.textContent, "snicol.com");
  assert.equal(wordmark.textContent, "snicol.com");
  assert.equal(mark.getAttribute("style"), null);
  assert.ok(bar instanceof HTMLElement);
  assert.ok(intro instanceof HTMLElement);
  assert.equal(intro.getAttribute("aria-hidden"), "true");
  assert.equal(intro.textContent, "");
  assert.equal(intro.querySelector("[data-case]"), null);
  const glyphs = [...intro.querySelectorAll("[data-ch]")].map((node) => node.getAttribute("data-ch"));
  assert.deepEqual(glyphs, ["s", "p", "e", "n", "c", "e", "r", "\u00a0", "n", "icol"]);
  const leaveIndex = [...intro.querySelectorAll("[data-motion='leave']")].map((node) => node.getAttribute("data-i"));
  assert.deepEqual(leaveIndex, ["0", "1", "2", "3", "4", "5", "5"]);
  assert.equal(mark.querySelector(".site-shell-wordmark-com")?.textContent, ".com");
  for (const glyph of glyphs) {
    assert.equal(glyph, glyph?.toLowerCase());
  }
  assert.equal(document.documentElement.hasAttribute("data-wordmark-play"), false);
  cleanup();
});

test("a leaving glyph is gone before the next glyph enters its box, and nothing leaves the baseline", () => {
  const pace = { hold: 600, step: 80, fade: 80, close: 270, com: 150 };
  assert.ok(springValue(0.58) > 1, "the spring curve should overshoot once");
  assert.equal(closeProgress(0.58), 1);
  assert.ok(comOpacity(wordmarkMotionEnd(6, pace) - 1, 6, pace) === 0);
  assert.equal(comOpacity(wordmarkMotionEnd(6, pace) + pace.com, 6, pace), 1);
  const total = wordmarkMotionEnd(6, pace) + pace.com;
  assert.ok(total >= 1300 && total <= 1500, `intro total ${total}ms is outside 1.3s to 1.5s`);
  const widths = [10, 9, 11, 8, 7, 12];
  const shift = 19;
  const sWidth = 8;
  const sFrom = 0;
  const letterFrom: number[] = [];
  let cursor = sWidth;
  for (const width of widths) {
    letterFrom.push(cursor);
    cursor += width;
  }
  const nicolFrom = cursor;
  const sTo = sFrom + shift;
  const nicolTo = nicolFrom + shift - widths.reduce((sum, width) => sum + width, 0);
  const left = (index: number | "s" | "nicol", time: number) => {
    if (index === "s") return packedX(time, sFrom, widths, 0, shift, pace, sTo);
    if (index === "nicol") return packedX(time, nicolFrom, widths, widths.length, shift, pace, nicolTo);
    return packedX(time, letterFrom[index] ?? 0, widths, index, shift, pace);
  };
  const end = wordmarkMotionEnd(widths.length, pace);
  assert.equal(packedX(0, nicolFrom, widths, widths.length, shift, pace, nicolTo), nicolFrom);
  assert.equal(packedX(end, nicolFrom, widths, widths.length, shift, pace, nicolTo), nicolTo);
  assert.equal(packedX(end, sFrom, widths, 0, shift, pace, sTo), sTo);

  for (let time = 0; time <= end; time += 10) {
    for (let index = 0; index < widths.length; index += 1) {
      const opacity = leavingOpacity(time, index, pace);
      if (opacity <= 0.02) continue;
      assert.equal(
        packOffset(time, widths, index + 1, pace) - packOffset(time, widths, index, pace),
        0,
        `letter ${index} still at opacity ${opacity} while its gap is already closing at ${time}ms`,
      );
      const mine = left(index, time);
      const next = index + 1 < widths.length ? left(index + 1, time) : left("nicol", time);
      assert.ok(
        next + 0.05 >= mine + (widths[index] ?? 0),
        `letter ${index} overlaps the next glyph at ${time}ms`,
      );
    }
    const firstOpacity = leavingOpacity(time, 0, pace);
    if (firstOpacity > 0.02) {
      assert.ok(left(0, time) + 0.05 >= left("s", time) + sWidth, `s overlaps p at ${time}ms`);
    }
  }

  const frames = wordmarkFrames(12, 30, widths, 3, shift, pace);
  for (const frame of frames) {
    assert.match(String(frame.transform), /, 30px, 0\)$/);
  }
});

test("a plain click on the current page replays the wordmark, and other clicks still navigate", () => {
  assert.equal(isPlainWordmarkClick({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, detail: 1 }), true);
  assert.equal(isPlainWordmarkClick({ button: 0, metaKey: true, ctrlKey: false, shiftKey: false, altKey: false, detail: 1 }), false);
  assert.equal(isPlainWordmarkClick({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, detail: 0 }), false);
  assert.equal(wordmarkClickStays("/", "", "/", "http://localhost/"), true);
  assert.equal(wordmarkClickStays("/portfolio", "", "/", "http://localhost/portfolio"), false);

  render(<SiteShell activeSection="home">{null}</SiteShell>);
  const link = screen.getByRole("link", { name: "snicol.com, home" });
  const plain = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 });
  link.dispatchEvent(plain);
  assert.equal(plain.defaultPrevented, true);
  assert.equal(link.getAttribute("href"), "/");
  cleanup();

  setReducedMotion(true);
  render(<SiteShell activeSection="home">{null}</SiteShell>);
  const reducedLink = screen.getByRole("link", { name: "snicol.com, home" });
  const reducedClick = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 });
  reducedLink.dispatchEvent(reducedClick);
  assert.equal(reducedClick.defaultPrevented, false);
  cleanup();
  setReducedMotion(false);
});

test("a failed or unreadable session check stays signed out", async () => {
  const originalFetch = globalThis.fetch;
  const cases = [
    async () => {
      throw new Error("offline");
    },
    async () => new Response("no", { status: 500 }),
    async () => Response.json({ signedIn: true, subject: "spencer" }),
    async () => Response.json({ signedIn: "yes" }),
    async () => new Response("not-json", { status: 200, headers: { "content-type": "text/plain" } }),
  ];

  try {
    for (const responder of cases) {
      let release: () => void = () => {};
      const finished = new Promise<void>((resolve) => {
        release = resolve;
      });
      globalThis.fetch = (async () => {
        try {
          return await responder();
        } finally {
          release();
        }
      }) as typeof fetch;
      render(<SiteShell session={{ kind: "discover" }}>{null}</SiteShell>);
      await act(async () => {
        await finished;
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      assertNoAccount();
      const menu = document.querySelector(".site-shell-menu");
      assert.ok(menu instanceof HTMLElement);
      assertSignedOutMenu(menu);
      cleanup();
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("page transitions opt in from the site shell and stay off for the CMS", () => {
  const payloadLayout = readFileSync(
    new URL("../../../../apps/content/src/app/(payload)/layout.tsx", import.meta.url),
    "utf8",
  );
  const siteStyles = [
    "apps/home/src/app/globals.css",
    "apps/portfolio/src/app/globals.css",
    "apps/design/src/app/globals.css",
    "apps/content/src/app/(site)/globals.css",
  ];
  for (const file of siteStyles) {
    const source = readFileSync(new URL(`../../../../${file}`, import.meta.url), "utf8");
    assert.match(source, /@import "@snicol\/ui\/site-shell\.css"/, file);
  }
  assert.doesNotMatch(payloadLayout, /site-shell\.css/);
  const payloadAdmin = readFileSync(new URL("../styles/payload-admin.css", import.meta.url), "utf8");
  assert.match(payloadAdmin, /@import "\.\/site-shell\.css";/);
  assert.match(payloadAdmin, /@view-transition \{\s*navigation: none;\s*\}/);
  assert.match(shellCss, /@media \(prefers-reduced-motion: no-preference\) \{\s*@view-transition \{\s*navigation: auto;\s*\}/);
  assert.doesNotMatch(tokenCss, /@view-transition/);
  assert.doesNotMatch(motionCss, /@view-transition/);
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /::view-transition-group\(\*\),\s*::view-transition-old\(\*\),\s*::view-transition-new\(\*\)\s*\{[^}]*animation:\s*none;/);
  assert.doesNotMatch(shellCss, /view-transition-name:\s*site-shell-frost/);
  assert.match(
    shellCss,
    /html\[data-theme-switch\] \.post-title\s*\{[^}]*view-transition-name:\s*none !important;/,
  );
  const printBlock = shellCss.slice(shellCss.indexOf("@media print"));
  assert.match(printBlock, /\.site-shell-bar,\s*\.site-shell-frost\s*\{[^}]*display:\s*none;/);
  assert.match(shellCss, /::view-transition-old\(root\)\s*\{[^}]*var\(--snicol-duration-color-enter\)/);
  assert.match(shellCss, /::view-transition-new\(root\)\s*\{[^}]*var\(--snicol-duration-enter\)/);
  assert.match(shellCss, /html\[data-theme-switch\]::view-transition-old\(root\)\s*\{[^}]*animation:\s*none;/);
  assert.match(
    shellCss,
    /html\[data-theme-switch\]::view-transition-new\(root\)\s*\{[^}]*snicol-theme-in var\(--snicol-duration-color-exit\)/,
  );
  assert.match(shellCss, /@keyframes snicol-theme-in\s*\{[\s\S]*?opacity:\s*0;[\s\S]*?opacity:\s*1;/);
  assert.match(shellCss, /::view-transition-group\(\*\.post-title\)\s*\{[^}]*var\(--snicol-duration-spring\)/);
  assert.match(shellCss, /::view-transition-group\(\*\.post-title\)\s*\{[^}]*var\(--snicol-ease-out\)/);
  assert.doesNotMatch(shellCss, /::view-transition-group\(\*\.post-title\)\s*\{[^}]*snicol-ease-spring/);
});

test("nav and menu show a mark before each label and the footer stays text", () => {
  render(<SiteShell pathname="/blog/how-rhythm-holds" session={{ kind: "known", signedIn: true }}>{null}</SiteShell>);
  const nav = screen.getByRole("navigation", { name: "Primary" });
  const home = [...nav.querySelectorAll("a")].find((link) => link.textContent === "Home");
  assert.ok(home instanceof HTMLElement);
  const avatar = home.querySelector(".site-shell-glyph img");
  const avatarSource = home.querySelector(".site-shell-glyph source");
  assert.match(avatar?.getAttribute("src") ?? "", /^data:image\/svg\+xml,/);
  assert.equal(avatar?.getAttribute("srcset"), null);
  assert.match(avatarSource?.getAttribute("srcset") ?? "", /\/icons\/home-32\.webp 2x/);
  assert.match(avatarSource?.getAttribute("srcset") ?? "", /\/icons\/home-16\.webp 1x/);
  assert.equal(avatarSource?.getAttribute("media"), "(min-width: 50.0625rem)");
  assert.equal(avatar?.getAttribute("alt"), "");
  assert.equal(avatar?.getAttribute("aria-hidden"), "true");
  assert.doesNotMatch(home.innerHTML, /spencer_profile_cartoon\.jpg/);
  assert.ok(home.querySelector(".site-shell-route-lamp"));
  for (const label of ["Portfolio", "Blog", "Design"]) {
    const link = [...nav.querySelectorAll("a")].find((node) => node.textContent === label);
    assert.ok(link instanceof HTMLElement, label);
    const mark = link.querySelector(".site-shell-glyph img");
    assert.equal(mark?.getAttribute("aria-hidden"), "true", label);
    assert.equal(mark?.getAttribute("width"), "16", label);
    assert.equal(mark?.getAttribute("loading"), "lazy", label);
    assert.ok(link.querySelector(".site-shell-route-lamp"), label);
  }
  for (const image of nav.querySelectorAll("img")) {
    const imageSrc = image.getAttribute("src");
    assert.equal(typeof imageSrc === "string" && imageSrc.length > 0, true);
  }
  const menu = document.querySelector(".site-shell-menu");
  assert.ok(menu instanceof HTMLElement);
  const rows = [...menu.querySelectorAll("a")];
  assert.equal(rows.length > 0, true);
  for (const row of rows) {
    assert.equal(row.querySelector(".site-shell-glyph img")?.getAttribute("aria-hidden"), "true", row.textContent ?? "");
  }
  assert.equal([...menu.querySelectorAll("button")].some((row) => row.textContent === "Sign out"), true);
  assert.equal(menu.querySelector("button .site-shell-glyph"), null);
  const footer = screen.getByRole("navigation", { name: "Footer" });
  assert.equal(footer.querySelector("img"), null);
  const wordmark = screen.getByRole("link", { name: "snicol.com, home" });
  const wordmarkMark = wordmark.querySelector(".site-shell-mark");
  assert.ok(wordmarkMark instanceof HTMLElement);
  assert.equal(wordmark.querySelector(".site-shell-glyph"), null);
  assert.match(shellCss, /\.site-shell-mark\s*\{\s*display:\s*inline;\s*\}/);
  assert.equal(topBack().classList.contains("site-shell-icon-button"), false);
  const brand = document.querySelector(".site-shell-brand");
  assert.ok(brand instanceof HTMLElement);
  assert.equal(brand.firstElementChild, topBack());
  assert.equal(brand.lastElementChild, wordmark);
  assert.doesNotMatch(shellCss, /\.site-shell-mark\s*\{[^}]*(?:width|height):\s*16px/);
  assert.doesNotMatch(shellCss, /\.site-shell-glyph\s*\{[^}]*color:\s*var\(--foreground\)/);
  assert.match(shellCss, /\.site-shell-glyph\s*\{[^}]*width:\s*16px/);
  assert.match(shellCss, /\.site-shell-glyph\s*\{[^}]*height:\s*16px/);
  assert.match(shellCss, /\.site-shell-menu a,\s*\n\.site-shell-menu button\s*\{[^}]*gap:\s*var\(--snicol-space-2\)/);
  const headerCss = readFileSync(new URL("../styles/site-page-header.css", import.meta.url), "utf8");
  assert.match(headerCss, /\.snicol-page-header__leading\s*\{[^}]*width:\s*var\(--snicol-space-12\)/);
  assert.match(headerCss, /\.snicol-page-header__leading\s*\{[^}]*background:\s*var\(--muted\)/);
  assert.match(headerCss, /\.snicol-page-header__leading\s*\{[^}]*box-shadow:\s*0 0 0 2px var\(--border\)/);
  assert.match(headerCss, /\.snicol-page-header__leading\s*\{[^}]*border-radius:\s*var\(--snicol-radius-pill\)/);
  assert.match(headerCss, /\.snicol-page-header__leading img\s*\{[^}]*object-fit:\s*contain/);
  assert.doesNotMatch(headerCss, /\.snicol-page-header__leading img\s*\{[^}]*scale\(1\.06\)/);
  cleanup();
});

test("Back is hidden on Home and top-level indexes, and detail pages link to the parent", () => {
  render(<SiteShell pathname="/">{null}</SiteShell>);
  assert.equal(queryTopBack(), null);
  const homeWordmark = screen.getByRole("link", { name: "snicol.com, home" });
  assert.equal(homeWordmark.parentElement?.classList.contains("site-shell-brand"), true);
  assert.equal(homeWordmark.previousElementSibling, null);
  cleanup();

  for (const pathname of ["/blog", "/portfolio", "/about", "/til"]) {
    render(<SiteShell pathname={pathname}>{null}</SiteShell>);
    assert.equal(queryTopBack(), null, pathname);
    cleanup();
  }

  render(<SiteShell pathname="/blog/how-rhythm-holds">{null}</SiteShell>);
  const back = topBack();
  assert.equal(back.classList.contains("site-shell-back"), true);
  assert.equal(back.classList.contains("site-shell-icon-button"), false);
  assert.equal(back.localName, "a");
  assert.equal(back.getAttribute("href"), "/blog");
  assert.equal(back.getAttribute("aria-label"), "Back to Blog");
  const icon = back.querySelector("svg");
  assert.equal(icon?.getAttribute("aria-hidden"), "true");
  assert.match(icon?.innerHTML ?? "", /stroke-linecap="round"/);
  assert.match(icon?.innerHTML ?? "", /stroke-width="1.5"/);
  assert.match(shellCss, /\.site-shell-back\s*\{[^}]*width:\s*2\.75rem;/);
  assert.match(shellCss, /\.site-shell-back\s*\{[^}]*height:\s*2\.75rem;/);
  assert.match(shellCss, /\.site-shell-back svg\s*\{[^}]*width:\s*1rem;/);
  assert.match(shellCss, /\.site-shell-brand\s*\{[^}]*gap:\s*var\(--snicol-space-2\)/);
  assert.match(
    shellCss,
    /\.site-shell-bar:not\(\[data-scrolled="true"\]\) \.site-shell-back\s*\{[^}]*--foreground:\s*var\(--site-shell-sky-ink\)/,
  );
  assert.match(shellCss, /\.site-shell-back:hover,[\s\S]*?\{[^}]*background:\s*var\(--muted\)/);
  assert.doesNotMatch(shellCss, /\.site-shell-back\s*\{[^}]*width:\s*2\.25rem/);
  cleanup();
});

test("the standalone corner Back sits in the rail, walks to the same parent as the top bar, and is absent where it should be", async () => {
  const user = userEvent.setup();
  const visits: string[] = [];
  const backs: string[] = [];
  const originalAssign = backNavigation.assign;
  const originalGo = backNavigation.go;
  backNavigation.assign = (href) => {
    visits.push(href);
  };
  let gone = 0;
  backNavigation.go = () => {
    backs.push("history");
    gone += 1;
    window.history.pushState(window.history.state, "", `/gone-${gone}`);
    window.dispatchEvent(new window.Event("popstate"));
  };
  try {
    render(<SiteShell pathname="/blog/how-rhythm-holds">{null}</SiteShell>);
    const corner = document.querySelector(".to-top-rail > .site-frame > .to-back");
    assert.ok(corner instanceof HTMLAnchorElement);
    assert.equal(corner.localName, "a");
    assert.equal(corner.getAttribute("aria-label"), "Back");
    assert.equal(corner.getAttribute("href"), "/blog");
    assert.equal(corner.hasAttribute("data-no-pending"), true);
    assert.equal(corner.querySelector("svg")?.getAttribute("aria-hidden"), "true");
    assert.equal(document.querySelector(".to-top-rail > .site-frame")?.firstElementChild, corner);
    assert.equal(document.querySelector(".to-top-rail > .site-frame")?.lastElementChild?.className, "to-top");
    await user.click(corner);
    assert.deepEqual(visits, ["/blog"]);
    assert.deepEqual(backs, []);
    visits.length = 0;
    assert.equal(topBack().getAttribute("href"), "/blog");
    cleanup();

    for (const pathname of ["/", undefined, "/cms", "/cms/collections/posts", "/blog", "/portfolio", "/notes", "/journal", "/admin"]) {
      render(<SiteShell pathname={pathname}>{null}</SiteShell>);
      assert.equal(document.querySelector(".to-back"), null, String(pathname));
      cleanup();
    }
    for (const pathname of ["/notes/id", "/journal/id"]) {
      render(<SiteShell pathname={pathname}>{null}</SiteShell>);
      const link = document.querySelector(".to-back");
      assert.ok(link instanceof HTMLAnchorElement, pathname);
      assert.equal(link.getAttribute("href"), pathname.startsWith("/notes") ? "/notes" : "/journal");
      assert.equal(document.querySelector(".to-top"), null, pathname);
      cleanup();
    }

    visits.length = 0;
    const view = render(<SiteShell pathname="/design">{null}</SiteShell>);
    window.history.pushState(window.history.state, "", "/design/motion");
    view.rerender(<SiteShell pathname="/design/motion">{null}</SiteShell>);
    const moved = document.querySelector(".to-back");
    assert.ok(moved instanceof HTMLElement);
    await user.click(moved);
    assert.equal(topBack().getAttribute("href"), "/design");
    assert.deepEqual(backs, ["history"]);
    assert.deepEqual(visits, []);
  } finally {
    backNavigation.assign = originalAssign;
    backNavigation.go = originalGo;
    window.history.replaceState(null, "", "/");
    cleanup();
  }
});

test("navigator.standalone marks the root so the CSS fallback can show the corner Back", () => {
  Object.defineProperty(window.navigator, "standalone", { configurable: true, value: true });
  try {
    render(<SiteShell pathname="/about">{null}</SiteShell>);
    assert.equal(document.documentElement.dataset.standalone, "true");
  } finally {
    Reflect.deleteProperty(window.navigator, "standalone");
    delete document.documentElement.dataset.standalone;
    cleanup();
  }
});

test("first entry, push, back, then Back again opens the parent path", () => {
  try {
    const view = render(<SiteShell pathname="/cms/collections/posts">{null}</SiteShell>);
    window.history.pushState(window.history.state, "", "/cms/collections/posts/2");
    view.rerender(<SiteShell pathname="/cms/collections/posts/2">{null}</SiteShell>);
    assert.equal(topBack().getAttribute("href"), "/cms/collections/posts");
    assert.equal(topBack().getAttribute("aria-label"), "Back to Posts");

    window.history.replaceState(stateWithDepth(window.history.state, 0), "");
    window.dispatchEvent(new window.Event("popstate"));
    view.rerender(<SiteShell pathname="/cms/collections/posts">{null}</SiteShell>);
    assert.equal(topBack().getAttribute("href"), "/cms");
    assert.equal(topBack().getAttribute("aria-label"), "Back to CMS");
  } finally {
    window.history.replaceState(null, "", "/");
    cleanup();
  }
});

test("Shift+Space on the corner Back scrolls and does not go back", async () => {
  const visits: string[] = [];
  const assign = backNavigation.assign;
  backNavigation.assign = (href) => {
    visits.push(href);
  };
  try {
    render(<SiteShell pathname="/design/motion">{null}</SiteShell>);
    const corner = document.querySelector(".to-back");
    assert.ok(corner instanceof HTMLAnchorElement);
    corner.focus();
    const down = new window.KeyboardEvent("keydown", {
      key: " ",
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    corner.dispatchEvent(down);
    assert.equal(down.defaultPrevented, false);
    const up = new window.KeyboardEvent("keyup", {
      key: " ",
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    corner.dispatchEvent(up);
    assert.equal(up.defaultPrevented, false);
    corner.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true, detail: 0 }));
    assert.deepEqual(visits, []);
  } finally {
    backNavigation.assign = assign;
    cleanup();
  }
});

test("Space on the corner Back uses the same path as a click and does not assign twice in one turn", async () => {
  const user = userEvent.setup();
  const visits: string[] = [];
  const assign = backNavigation.assign;
  backNavigation.assign = (href) => {
    visits.push(href);
  };
  try {
    render(<SiteShell pathname="/design/motion">{null}</SiteShell>);
    const corner = document.querySelector(".to-back");
    assert.ok(corner instanceof HTMLAnchorElement);
    corner.focus();
    await user.keyboard(" ");
    assert.deepEqual(visits, ["/design"]);
    visits.length = 0;
    await user.click(corner);
    assert.deepEqual(visits, ["/design"]);
  } finally {
    backNavigation.assign = assign;
    cleanup();
  }
});

test("a click calls history.go once and does not open the parent path", async () => {
  const user = userEvent.setup();
  const visits: string[] = [];
  const deltas: number[] = [];
  const assign = backNavigation.assign;
  const go = backNavigation.go;
  backNavigation.assign = (href) => {
    visits.push(href);
  };
  backNavigation.go = (delta) => {
    deltas.push(delta);
    window.dispatchEvent(new window.Event("popstate"));
  };
  try {
    const view = render(<SiteShell pathname="/blog">{null}</SiteShell>);
    window.history.pushState(window.history.state, "", "/blog/how-rhythm-holds");
    view.rerender(<SiteShell pathname="/blog/how-rhythm-holds">{null}</SiteShell>);
    const corner = document.querySelector(".to-back");
    assert.ok(corner instanceof HTMLAnchorElement);
    await user.click(corner);
    assert.deepEqual(deltas, [-1]);
    assert.deepEqual(visits, []);
  } finally {
    backNavigation.assign = assign;
    backNavigation.go = go;
    window.history.replaceState(null, "", "/");
    cleanup();
  }
});

test("the wordmark clears 4.5:1 on the header sky in light and dark", (t) => {
  const backdropCss = readFileSync(new URL("../styles/backdrop.css", import.meta.url), "utf8");
  assert.match(
    shellCss,
    /html\[data-theme="dark"\] \.site-shell-bar:not\(\[data-scrolled="true"\]\) \.site-shell-wordmark-s,\s*html\[data-theme="dark"\] \.site-shell-bar\[data-scrolled="true"\] \.site-shell-wordmark-s\s*\{\s*color:\s*var\(--foreground\);/,
  );
  assert.match(
    shellCss,
    /html:not\(\[data-theme="light"\]\) \.site-shell-bar:not\(\[data-scrolled="true"\]\) \.site-shell-wordmark-s,\s*html:not\(\[data-theme="light"\]\) \.site-shell-bar\[data-scrolled="true"\] \.site-shell-wordmark-s\s*\{\s*color:\s*var\(--foreground\);/,
  );
  assert.match(
    shellCss,
    /\.site-shell-bar:not\(\[data-scrolled="true"\]\) \.site-shell-wordmark-s,\s*\.site-shell-bar\[data-scrolled="true"\] \.site-shell-wordmark-s\s*\{\s*color:\s*color-mix\(in srgb, var\(--snicol-brand-copper\) 62%, black\);/,
  );
  assert.match(
    shellCss,
    /\.site-shell-bar:not\(\[data-scrolled="true"\]\) \.site-shell-wordmark,\s*\.site-shell-bar:not\(\[data-scrolled="true"\]\) \.site-shell-nav\s*\{\s*--foreground:\s*var\(--site-shell-sky-ink\);/,
  );
  assert.equal(
    backdropCss.match(/--sky-bar:\s*color-mix\(in srgb, var\(--brand-sun\) 42%, var\(--background\)\)/g)?.length,
    1,
  );
  assert.equal(
    backdropCss.match(/--sky-bar:\s*color-mix\(in srgb, var\(--brand-deep\) 20%, var\(--background\)\)/g)?.length,
    2,
  );
  assert.equal(
    backdropCss.match(/--sky-top:\s*color-mix\(in srgb, var\(--brand-deep\) 48%, var\(--background\)\)/g)?.length,
    2,
  );

  const channels = (hex: string) => [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
  const mix = (first: readonly number[], second: readonly number[], amount: number) =>
    first.map((channel, index) => channel * amount + (second[index] ?? 0) * (1 - amount));
  const luminance = (rgb: readonly number[]) => {
    const linear = rgb.map((channel) => {
      const unit = channel / 255;
      return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
    });
    return (linear[0] ?? 0) * 0.2126 + (linear[1] ?? 0) * 0.7152 + (linear[2] ?? 0) * 0.0722;
  };
  const ratio = (foreground: readonly number[], background: readonly number[]) => {
    const [lighter, darker] = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
    return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
  };

  const light = snicolTheme.colors.light;
  const dark = snicolTheme.colors.dark;
  const lightCopper = tokenCss.match(/--snicol-brand-copper:\s*(#[0-9a-f]{6})/)?.[1];
  assert.equal(lightCopper, "#b4461f");
  if (lightCopper === undefined) throw new Error("missing copper token");
  const lightSky = mix(channels(light.brandSun), channels(light.background), 0.42);
  const lightS = mix(channels(lightCopper), [0, 0, 0], 0.62);
  const lightNicol = channels(light.foreground);
  const darkSky = mix(channels(dark.brandDeep), channels(dark.background), 0.2);
  const darkSkyTop = mix(channels(dark.brandDeep), channels(dark.background), 0.48);
  const darkInk = mix(channels(dark.foreground), [255, 255, 255], 0.55);
  const lightSRatio = ratio(lightS, lightSky);
  const lightNicolRatio = ratio(lightNicol, lightSky);
  const darkSRatio = ratio(darkInk, darkSky);
  const darkSTopRatio = ratio(darkInk, darkSkyTop);
  const darkNicolRatio = ratio(darkInk, darkSky);
  const darkNicolTopRatio = ratio(darkInk, darkSkyTop);
  t.diagnostic(
    `light s ${lightSRatio.toFixed(2)} nicol ${lightNicolRatio.toFixed(2)} dark s ${darkSRatio.toFixed(2)} sky-top ${darkSTopRatio.toFixed(2)} nicol ${darkNicolRatio.toFixed(2)} sky-top ${darkNicolTopRatio.toFixed(2)}`,
  );
  assert.ok(lightSRatio >= 4.5, `light s ${lightSRatio.toFixed(2)}`);
  assert.ok(lightNicolRatio >= 4.5, `light nicol ${lightNicolRatio.toFixed(2)}`);
  assert.ok(darkSRatio >= 4.5, `dark s on sky-bar ${darkSRatio.toFixed(2)}`);
  assert.ok(darkSTopRatio >= 4.5, `dark s on sky-top ${darkSTopRatio.toFixed(2)}`);
  assert.ok(darkNicolRatio >= 4.5, `dark nicol on sky-bar ${darkNicolRatio.toFixed(2)}`);
  assert.ok(darkNicolTopRatio >= 4.5, `dark nicol on sky-top ${darkNicolTopRatio.toFixed(2)}`);
});

function installFakeTimers(t: import("node:test").TestContext) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const set = window.setTimeout.bind(window);
  const clear = window.clearTimeout.bind(window);
  window.setTimeout = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) =>
    setTimeout(handler as () => void, timeout, ...args)) as typeof window.setTimeout;
  window.clearTimeout = ((id?: number) => {
    clearTimeout(id);
  }) as typeof window.clearTimeout;
  t.after(() => {
    window.setTimeout = set;
    window.clearTimeout = clear;
    t.mock.timers.reset();
  });
}

function clickLink(link: Element, init: MouseEventInit = {}) {
  const event = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  link.dispatchEvent(event);
  return event;
}

let trustedDispatchInstalled = false;

function installJsdomTrustedClicks() {
  if (trustedDispatchInstalled) return;
  const symbol = Object.getOwnPropertySymbols(document).find((item) => item.description === "impl");
  if (!symbol) return;
  const root: unknown = Reflect.get(document, symbol);
  if (typeof root !== "object" || root === null) return;
  let owner: object | null = root;
  while (owner && !Object.prototype.hasOwnProperty.call(owner, "dispatchEvent")) {
    const parent: unknown = Object.getPrototypeOf(owner);
    owner = typeof parent === "object" && parent !== null ? parent : null;
  }
  if (!owner) return;
  const original: unknown = Reflect.get(owner, "dispatchEvent");
  if (typeof original !== "function") return;
  Reflect.set(owner, "dispatchEvent", function (this: object, eventImpl: object) {
    if (Reflect.get(eventImpl, "_snicolTrusted") === true) {
      Reflect.set(eventImpl, "isTrusted", true);
      const dispatch: unknown = Reflect.get(this, "_dispatch");
      if (typeof dispatch !== "function") return false;
      return Reflect.apply(dispatch, this, [eventImpl]);
    }
    return Reflect.apply(original, this, [eventImpl]);
  });
  trustedDispatchInstalled = true;
}

function trustedClick(link: Element, init: MouseEventInit = {}) {
  installJsdomTrustedClicks();
  const event = new window.MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    button: 0,
    detail: 1,
    ...init,
  });
  const symbol = Object.getOwnPropertySymbols(event).find((item) => item.description === "impl");
  if (!symbol) throw new Error("jsdom event has no impl");
  const impl: unknown = Reflect.get(event, symbol);
  if (typeof impl !== "object" || impl === null) throw new Error("jsdom event impl is missing");
  Reflect.set(impl, "_snicolTrusted", true);
  link.dispatchEvent(event);
  return event;
}

function holdFrames(t: import("node:test").TestContext) {
  const frames: FrameRequestCallback[] = [];
  const previousFrame = globalThis.requestAnimationFrame;
  const previousCancel = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  };
  globalThis.cancelAnimationFrame = () => {};
  t.after(() => {
    globalThis.requestAnimationFrame = previousFrame;
    globalThis.cancelAnimationFrame = previousCancel;
  });
  return frames;
}

test("a slow client navigation shows the cue after 250 ms and keeps it for 400 ms", (t) => {
  installFakeTimers(t);
  const view = render(<SiteShell pathname="/">{null}</SiteShell>);
  const status = document.querySelector(".site-shell-status");
  assert.ok(status instanceof HTMLElement);
  assert.equal(status.getAttribute("role"), "status");
  assert.equal(status.getAttribute("aria-live"), "polite");
  assert.equal(status.textContent, "");
  const portfolio = [...screen.getByRole("navigation", { name: "Primary" }).querySelectorAll("a")].find(
    (link) => link.textContent === "Portfolio",
  );
  assert.ok(portfolio instanceof HTMLAnchorElement);
  portfolio.addEventListener("click", (event) => event.preventDefault());
  clickLink(portfolio);
  t.mock.timers.tick(0);
  t.mock.timers.tick(249);
  assert.equal(portfolio.getAttribute("data-pending"), null);
  assert.equal(portfolio.getAttribute("aria-busy"), null);
  assert.equal(status.textContent, "");
  t.mock.timers.tick(1);
  assert.equal(portfolio.getAttribute("data-pending"), "true");
  assert.equal(portfolio.getAttribute("aria-busy"), "true");
  assert.equal(status.textContent, "Loading Portfolio");
  assert.equal(document.activeElement === portfolio, false);

  view.rerender(<SiteShell pathname="/portfolio">{null}</SiteShell>);
  t.mock.timers.tick(399);
  assert.equal(portfolio.getAttribute("data-pending"), "true");
  t.mock.timers.tick(1);
  assert.equal(portfolio.getAttribute("data-pending"), null);
  assert.equal(portfolio.getAttribute("aria-busy"), null);
  assert.equal(status.textContent, "");
  cleanup();
});

function routeLink(label: string): HTMLAnchorElement {
  const link = [...screen.getByRole("navigation", { name: "Primary" }).querySelectorAll("a")].find(
    (node) => node.textContent === label,
  );
  assert.ok(link instanceof HTMLAnchorElement, label);
  return link;
}

test("a fast pathname change, a second click, pageshow, and the safety timer clear the cue", async (t) => {
  installFakeTimers(t);
  const view = render(<SiteShell pathname="/">{null}</SiteShell>);
  const status = document.querySelector(".site-shell-status");
  assert.ok(status instanceof HTMLElement);
  const hold = (link: HTMLAnchorElement) => {
    link.addEventListener("click", (event) => event.preventDefault());
  };
  hold(routeLink("Blog"));
  hold(routeLink("Design"));

  clickLink(routeLink("Blog"));
  t.mock.timers.tick(0);
  view.rerender(<SiteShell pathname="/blog">{null}</SiteShell>);
  t.mock.timers.tick(8000);
  assert.equal(routeLink("Blog").getAttribute("data-pending"), null);
  assert.equal(status.textContent, "");

  view.rerender(<SiteShell pathname="/">{null}</SiteShell>);
  hold(routeLink("Blog"));
  hold(routeLink("Design"));
  clickLink(routeLink("Blog"));
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(routeLink("Blog").getAttribute("data-pending"), "true");
  clickLink(routeLink("Design"));
  assert.equal(routeLink("Blog").getAttribute("data-pending"), null);
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(routeLink("Design").getAttribute("data-pending"), "true");
  assert.equal(status.textContent, "Loading Design");
  t.mock.timers.tick(7750);
  assert.equal(routeLink("Design").getAttribute("data-pending"), null);
  assert.equal(status.textContent, "");

  clickLink(routeLink("Blog"));
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(routeLink("Blog").getAttribute("aria-busy"), "true");
  const pageShow = new window.Event("pageshow");
  Object.defineProperty(pageShow, "persisted", { value: true });
  window.dispatchEvent(pageShow);
  assert.equal(routeLink("Blog").getAttribute("data-pending"), null);
  assert.equal(routeLink("Blog").getAttribute("aria-busy"), null);
  assert.equal(status.textContent, "");

  let rejectFinished: (reason: unknown) => void = () => {};
  const finished = new Promise<void>((_resolve, reject) => {
    rejectFinished = reject;
  });
  Object.defineProperty(document, "activeViewTransition", { configurable: true, value: { finished } });
  clickLink(routeLink("Design"));
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(routeLink("Design").getAttribute("data-pending"), "true");
  view.rerender(<SiteShell pathname="/design">{null}</SiteShell>);
  t.mock.timers.tick(400);
  assert.equal(routeLink("Design").getAttribute("data-pending"), "true");
  rejectFinished(new Error("transition failed"));
  await finished.catch(() => undefined);
  assert.equal(routeLink("Design").getAttribute("data-pending"), null);
  assert.equal(status.textContent, "");
  Reflect.deleteProperty(document, "activeViewTransition");

  const blog = routeLink("Blog");
  clickLink(blog, { metaKey: true });
  blog.setAttribute("target", "_blank");
  clickLink(blog, { button: 1 });
  t.mock.timers.tick(8000);
  assert.equal(blog.getAttribute("data-pending"), null);
  cleanup();
});

test("a pending menu link marks the menu button and clears with the link", (t) => {
  installFakeTimers(t);
  render(<SiteShell pathname="/">{null}</SiteShell>);
  const button = screen.getByRole("button", { name: "Open menu" });
  act(() => {
    button.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
  });
  const menu = document.querySelector(".site-shell-menu");
  assert.ok(menu instanceof HTMLElement);
  const about = menu.querySelector('a[href="/about"]');
  assert.ok(about instanceof HTMLAnchorElement);
  assert.ok(about.closest(".site-shell-menu"));
  about.addEventListener("click", (event) => event.preventDefault());
  act(() => {
    clickLink(about);
  });
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(about.getAttribute("data-pending"), "true");
  assert.equal(about.getAttribute("aria-busy"), "true");
  assert.equal(button.getAttribute("data-pending"), "true");
  assert.equal(button.getAttribute("aria-busy"), "true");
  const status = document.querySelector(".site-shell-status");
  assert.equal(status?.textContent, "Loading About");
  t.mock.timers.tick(7750);
  assert.equal(about.getAttribute("data-pending"), null);
  assert.equal(about.getAttribute("aria-busy"), null);
  assert.equal(button.getAttribute("data-pending"), null);
  assert.equal(button.getAttribute("aria-busy"), null);
  assert.equal(status?.textContent, "");
  cleanup();
});

test("the menu button carries the pending pill and the menu link rule is gone", () => {
  assert.doesNotMatch(shellCss, /\.site-shell-menu a\[data-pending\]/);
  assert.match(shellCss, /\.site-shell-menu-button\[data-pending\]\s*\{[^}]*color:\s*var\(--snicol-brand-copper\);/);
  assert.match(motionCss, /\.site-shell-menu-button::before\s*\{[^}]*background:\s*var\(--muted\);/);
  assert.match(motionCss, /\.site-shell-menu-button::before\s*\{[^}]*border-radius:\s*var\(--snicol-radius-sm\);/);
  assert.match(motionCss, /\.site-shell-menu-button\[data-pending\]::before\s*\{[^}]*opacity:\s*1;/);
  assert.match(
    motionCss,
    /\.site-shell-menu-button::before\s*\{[^}]*transition-duration:\s*var\(--snicol-motion-duration-normal\);/,
  );
  assert.match(
    motionCss,
    /\.site-shell-menu-button::before\s*\{[^}]*transition-timing-function:\s*var\(--snicol-ease-out\);/,
  );
  assert.doesNotMatch(motionCss, /\.site-shell-menu-button\[data-pending\][^{]*underline/);
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.site-shell-menu-button::before[\s\S]*?\{[^}]*transition:\s*none;/);
});

test("the acknowledgement, the breath, and the cue share one clear path", (t) => {
  installFakeTimers(t);
  const view = render(<SiteShell pathname="/">{null}</SiteShell>);
  const status = document.querySelector(".site-shell-status");
  assert.ok(status instanceof HTMLElement);
  const hold = (link: HTMLAnchorElement) => {
    link.addEventListener("click", (event) => event.preventDefault());
  };
  hold(routeLink("Portfolio"));
  hold(routeLink("Blog"));
  hold(routeLink("Design"));

  clickLink(routeLink("Portfolio"), { detail: 0 });
  assert.equal(routeLink("Portfolio").getAttribute("data-ack"), "true");
  assert.equal(routeLink("Portfolio").getAttribute("data-pending"), null);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  assert.equal(status.textContent, "");
  t.mock.timers.tick(0);
  view.rerender(<SiteShell pathname="/portfolio">{null}</SiteShell>);
  assert.equal(routeLink("Portfolio").getAttribute("data-ack"), null);
  assert.equal(routeLink("Portfolio").getAttribute("data-pending"), null);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);

  view.rerender(<SiteShell pathname="/">{null}</SiteShell>);
  hold(routeLink("Portfolio"));
  hold(routeLink("Blog"));
  hold(routeLink("Design"));
  clickLink(routeLink("Portfolio"));
  t.mock.timers.tick(0);
  t.mock.timers.tick(249);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  t.mock.timers.tick(1);
  assert.equal(routeLink("Portfolio").getAttribute("data-ack"), "true");
  assert.equal(routeLink("Portfolio").getAttribute("data-pending"), "true");
  assert.equal(routeLink("Portfolio").getAttribute("aria-busy"), "true");
  assert.equal(document.documentElement.getAttribute("data-navigating"), "true");
  assert.equal(status.textContent, "Loading Portfolio");
  view.rerender(<SiteShell pathname="/portfolio">{null}</SiteShell>);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  assert.equal(routeLink("Portfolio").getAttribute("data-ack"), "true");
  assert.equal(routeLink("Portfolio").getAttribute("data-pending"), "true");
  t.mock.timers.tick(399);
  assert.equal(routeLink("Portfolio").getAttribute("data-ack"), "true");
  t.mock.timers.tick(1);
  assert.equal(routeLink("Portfolio").getAttribute("data-ack"), null);
  assert.equal(routeLink("Portfolio").getAttribute("data-pending"), null);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  assert.equal(status.textContent, "");

  view.rerender(<SiteShell pathname="/">{null}</SiteShell>);
  hold(routeLink("Blog"));
  hold(routeLink("Design"));
  clickLink(routeLink("Blog"));
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(routeLink("Blog").getAttribute("data-ack"), "true");
  assert.equal(document.documentElement.getAttribute("data-navigating"), "true");
  clickLink(routeLink("Design"));
  assert.equal(routeLink("Blog").getAttribute("data-ack"), null);
  assert.equal(routeLink("Blog").getAttribute("data-pending"), null);
  assert.equal(routeLink("Design").getAttribute("data-ack"), "true");
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(routeLink("Design").getAttribute("data-pending"), "true");
  assert.equal(document.documentElement.getAttribute("data-navigating"), "true");
  const pageShow = new window.Event("pageshow");
  Object.defineProperty(pageShow, "persisted", { value: true });
  window.dispatchEvent(pageShow);
  assert.equal(routeLink("Design").getAttribute("data-ack"), null);
  assert.equal(routeLink("Design").getAttribute("data-pending"), null);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);

  clickLink(routeLink("Blog"));
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(document.documentElement.getAttribute("data-navigating"), "true");
  t.mock.timers.tick(7750);
  assert.equal(routeLink("Blog").getAttribute("data-ack"), null);
  assert.equal(routeLink("Blog").getAttribute("data-pending"), null);
  assert.equal(routeLink("Blog").getAttribute("aria-busy"), null);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  assert.equal(status.textContent, "");
  cleanup();
});

test("a visible document clears a pending hop and a hidden document does not", (t) => {
  installFakeTimers(t);
  render(<SiteShell pathname="/">{null}</SiteShell>);
  const status = document.querySelector(".site-shell-status");
  assert.ok(status instanceof HTMLElement);
  const portfolio = routeLink("Portfolio");
  portfolio.addEventListener("click", (event) => event.preventDefault());
  const setVisibility = (state: "visible" | "hidden") => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    document.dispatchEvent(new window.Event("visibilitychange"));
  };
  t.after(() => {
    Reflect.deleteProperty(document, "visibilityState");
  });

  document.dispatchEvent(new window.Event("visibilitychange"));
  assert.equal(portfolio.getAttribute("data-ack"), null);
  assert.equal(portfolio.getAttribute("data-pending"), null);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  assert.equal(status.textContent, "");

  clickLink(portfolio);
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(portfolio.getAttribute("data-ack"), "true");
  assert.equal(portfolio.getAttribute("data-pending"), "true");
  assert.equal(document.documentElement.getAttribute("data-navigating"), "true");
  assert.equal(status.textContent, "Loading Portfolio");
  setVisibility("hidden");
  assert.equal(portfolio.getAttribute("data-ack"), "true");
  assert.equal(portfolio.getAttribute("data-pending"), "true");
  assert.equal(document.documentElement.getAttribute("data-navigating"), "true");
  assert.equal(status.textContent, "Loading Portfolio");
  setVisibility("visible");
  assert.equal(portfolio.getAttribute("data-ack"), null);
  assert.equal(portfolio.getAttribute("data-pending"), null);
  assert.equal(portfolio.getAttribute("aria-busy"), null);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  assert.equal(status.textContent, "");
  t.mock.timers.tick(8000);
  assert.equal(status.textContent, "");
  cleanup();
});

test("ignored clicks never hold an acknowledgement or arm the breath", (t) => {
  installFakeTimers(t);
  render(<SiteShell pathname="/">{null}</SiteShell>);
  const portfolio = routeLink("Portfolio");
  portfolio.addEventListener("click", (event) => event.preventDefault());
  for (const init of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
    clickLink(portfolio, init);
    assert.equal(portfolio.getAttribute("data-ack"), null, JSON.stringify(init));
  }

  const blog = routeLink("Blog");
  blog.addEventListener("click", (event) => event.preventDefault());
  blog.setAttribute("target", "_blank");
  clickLink(blog);
  blog.removeAttribute("target");
  blog.setAttribute("download", "");
  clickLink(blog);
  blog.removeAttribute("download");
  assert.equal(blog.getAttribute("data-ack"), null);

  const outside = document.createElement("a");
  outside.href = "mailto:spencer.nicol@gmail.com";
  outside.textContent = "Mail";
  outside.addEventListener("click", (event) => event.preventDefault());
  document.body.appendChild(outside);
  clickLink(outside);
  assert.equal(outside.getAttribute("data-ack"), null);

  const hash = document.createElement("a");
  hash.href = `${window.location.pathname}${window.location.search}#main-content`;
  hash.textContent = "Skip";
  hash.addEventListener("click", (event) => event.preventDefault());
  document.body.appendChild(hash);
  clickLink(hash);
  assert.equal(hash.getAttribute("data-ack"), null);

  const same = document.createElement("a");
  same.href = `${window.location.pathname}${window.location.search}`;
  same.textContent = "Here";
  same.addEventListener("click", (event) => event.preventDefault());
  document.body.appendChild(same);
  clickLink(same);
  assert.equal(same.getAttribute("data-ack"), null);

  const blocked = document.createElement("a");
  blocked.href = "https://example.com/away";
  blocked.textContent = "Away";
  document.body.appendChild(blocked);
  blocked.addEventListener("click", (event) => event.preventDefault());
  clickLink(blocked);
  assert.equal(blocked.getAttribute("data-ack"), "true");
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  t.mock.timers.tick(0);
  assert.equal(blocked.getAttribute("data-ack"), null);
  t.mock.timers.tick(8000);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  assert.equal(blocked.getAttribute("data-pending"), null);
  cleanup();
});

test("a trusted click paints the acknowledgement, then replays once", (t) => {
  installFakeTimers(t);
  const frames = holdFrames(t);
  render(<SiteShell pathname="/">{null}</SiteShell>);
  const portfolio = routeLink("Portfolio");
  const blog = routeLink("Blog");
  let portfolioClicks = 0;
  let blogClicks = 0;
  portfolio.addEventListener("click", (event) => {
    portfolioClicks += 1;
    event.preventDefault();
  });
  blog.addEventListener("click", (event) => {
    blogClicks += 1;
    event.preventDefault();
  });
  const focused = document.activeElement;
  const baseline = frames.length;

  const first = trustedClick(portfolio);
  assert.equal(first.defaultPrevented, true);
  assert.equal(portfolioClicks, 0);
  assert.equal(portfolio.getAttribute("data-ack"), "true");
  assert.equal(portfolio.getAttribute("data-pending"), null);
  assert.equal(document.activeElement, focused);
  assert.equal(frames.length, baseline + 1);

  const second = trustedClick(blog);
  assert.equal(second.defaultPrevented, true);
  assert.equal(blogClicks, 0);
  assert.equal(blog.getAttribute("data-ack"), null);
  assert.equal(portfolio.getAttribute("data-ack"), "true");
  assert.equal(frames.length, baseline + 1);

  const frame = frames[baseline];
  assert.ok(frame);
  frame(0);
  assert.equal(portfolioClicks, 1);
  assert.equal(blogClicks, 0);
  t.mock.timers.tick(0);
  t.mock.timers.tick(24);
  frame(0);
  assert.equal(portfolioClicks, 1);
  assert.equal(blogClicks, 0);
  t.mock.timers.tick(225);
  assert.equal(portfolio.getAttribute("data-pending"), null);
  t.mock.timers.tick(1);
  assert.equal(portfolio.getAttribute("data-pending"), "true");
  assert.equal(portfolio.getAttribute("data-ack"), "true");
  const status = document.querySelector(".site-shell-status");
  assert.equal(status?.textContent, "Loading Portfolio");
  cleanup();
});

test("the hold releases on the 24 ms cap and an untrusted click skips it", (t) => {
  installFakeTimers(t);
  const frames = holdFrames(t);
  render(<SiteShell pathname="/">{null}</SiteShell>);
  const portfolio = routeLink("Portfolio");
  let clicks = 0;
  let shellPrevented = true;
  portfolio.addEventListener("click", (event) => {
    clicks += 1;
    shellPrevented = event.defaultPrevented;
    event.preventDefault();
  });

  const baseline = frames.length;
  trustedClick(portfolio, { detail: 0 });
  assert.equal(clicks, 0);
  assert.equal(portfolio.getAttribute("data-ack"), "true");
  assert.equal(frames.length, baseline + 1);
  t.mock.timers.tick(23);
  assert.equal(clicks, 0);
  t.mock.timers.tick(1);
  assert.equal(clicks, 1);
  const frame = frames[baseline];
  assert.ok(frame);
  frame(0);
  t.mock.timers.tick(0);
  assert.equal(clicks, 1);

  clicks = 0;
  shellPrevented = true;
  portfolio.removeAttribute("data-ack");
  const beforePlain = frames.length;
  clickLink(portfolio);
  assert.equal(shellPrevented, false);
  assert.equal(clicks, 1);
  assert.equal(frames.length, beforePlain);
  assert.equal(portfolio.getAttribute("data-ack"), "true");
  cleanup();
});

test("a trusted modified click is not held", (t) => {
  installFakeTimers(t);
  const frames = holdFrames(t);
  render(<SiteShell pathname="/">{null}</SiteShell>);
  const portfolio = routeLink("Portfolio");
  const baseline = frames.length;
  let clicks = 0;
  portfolio.addEventListener("click", () => {
    clicks += 1;
  });
  for (const init of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
    const event = trustedClick(portfolio, init);
    assert.equal(event.defaultPrevented, false, JSON.stringify(init));
    assert.equal(portfolio.getAttribute("data-ack"), null, JSON.stringify(init));
  }
  const blank = routeLink("Blog");
  blank.setAttribute("target", "_blank");
  const opened = trustedClick(blank);
  assert.equal(opened.defaultPrevented, false);
  assert.equal(blank.getAttribute("data-ack"), null);
  assert.equal(frames.length, baseline);
  assert.equal(clicks, 5);
  cleanup();
});

test("a menu link acknowledges the hamburger before the cue", (t) => {
  installFakeTimers(t);
  const view = render(<SiteShell pathname="/">{null}</SiteShell>);
  const button = screen.getByRole("button", { name: "Open menu" });
  act(() => {
    button.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
  });
  const about = document.querySelector('.site-shell-menu a[href="/about"]');
  assert.ok(about instanceof HTMLAnchorElement);
  about.addEventListener("click", (event) => event.preventDefault());
  act(() => {
    clickLink(about);
  });
  assert.equal(about.getAttribute("data-ack"), "true");
  assert.equal(button.getAttribute("data-ack"), "true");
  assert.equal(button.getAttribute("data-pending"), null);
  assert.equal(button.getAttribute("aria-busy"), null);
  t.mock.timers.tick(0);
  t.mock.timers.tick(250);
  assert.equal(button.getAttribute("data-pending"), "true");
  assert.equal(button.getAttribute("aria-busy"), "true");
  assert.equal(document.documentElement.getAttribute("data-navigating"), "true");
  view.unmount();
  assert.equal(about.getAttribute("data-ack"), null);
  assert.equal(button.getAttribute("data-ack"), null);
  assert.equal(button.getAttribute("data-pending"), null);
  assert.equal(document.documentElement.getAttribute("data-navigating"), null);
  cleanup();
});

test("ack and breath rules use the nav dim token and leave the admin shell alone", () => {
  assert.match(tokenCss, /--snicol-nav-dim:\s*0\.85;/);
  const ackAt = motionCss.indexOf('a[data-ack="true"]');
  const cueAt = motionCss.indexOf("a[data-pending]");
  assert.ok(ackAt > 0 && ackAt < cueAt);
  assert.match(motionCss, /\.post-row:active[\s\S]*scale\(0\.985\)/);
  assert.match(motionCss, /\.work-card\[data-ack="true"\][\s\S]*translateY\(0\) scale\(0\.96\)/);
  assert.match(motionCss, /\.site-shell-wordmark\[data-ack="true"\]\s*\{[^}]*scale\(0\.96\)/);
  assert.match(motionCss, /\.site-shell-route\[data-ack="true"\] \.site-shell-route-lamp\s*\{[^}]*opacity:\s*1;/);
  assert.doesNotMatch(motionCss, /\.site-shell-route\[data-ack="true"\]::before/);
  assert.doesNotMatch(motionCss, /\.site-shell-menu-button\[data-ack="true"\]::before/);
  assert.doesNotMatch(motionCss, /\[data-ack="true"\][^{]*text-decoration-line:\s*underline/);
  assert.doesNotMatch(motionCss, /\.work-card\[data-ack="true"\],\s*\.work-card\[data-pending\]/);
  assert.doesNotMatch(motionCss, /\.work-card\[data-ack="true"\] h2/);
  assert.match(motionCss, /\.catalog-row\[data-ack="true"\] \.catalog-row-title/);
  assert.doesNotMatch(motionCss, /\.directory-card\[data-ack="true"\] \.directory-card-title/);
  assert.doesNotMatch(motionCss, /\.directory-card\[data-ack="true"\] \.directory-card-frame/);
  assert.match(motionCss, /\.post-row\[data-ack="true"\] \.post-title/);
  assert.match(motionCss, /\.post-row\[data-ack="true"\] \.post-title \{\s*color:\s*var\(--snicol-brand-copper\);/);
  assert.match(
    motionCss,
    /\.catalog-row\[data-ack="true"\],\s*\.catalog-row\[data-ack="true"\] \.catalog-row-title,\s*\.post-row\[data-ack="true"\] \.post-title \{\s*transition-duration:\s*0s;/,
  );
  assert.match(motionCss, /html:has\(\[data-ack="true"\]\)::before\s*\{[^}]*height:\s*3px;/);
  assert.match(motionCss, /transform:\s*scaleX\(0\.3\);/);
  assert.match(motionCss, /@keyframes snicol-nav-line\s*\{[^}]*scaleX\(0\.9\)/);
  assert.match(
    motionCss,
    /\.site-shell-wordmark\[data-ack="true"\] \{\s*transition-property:\s*transform;\s*transition-duration:\s*var\(--snicol-duration-press\);/,
  );
  assert.match(
    motionCss,
    /\.site-shell-route\[data-ack="true"\] \.site-shell-route-lamp \{\s*transition-duration:\s*var\(--snicol-motion-duration-fast\);/,
  );
  const forced = motionCss.slice(motionCss.indexOf("@media (forced-colors: active)"));
  assert.doesNotMatch(forced, /\.work-card\[data-ack="true"\]/);
  assert.doesNotMatch(forced, /\.directory-card\[data-ack="true"\]/);
  assert.match(forced, /\.post-row\[data-ack="true"\]/);
  assert.match(forced, /\.catalog-row\[data-ack="true"\][\s\S]*border-color:\s*Highlight;/);
  assert.match(forced, /html:has\(\[data-ack="true"\]\)::before\s*\{[^}]*background:\s*Highlight !important;/);

  const breathStart = motionCss.indexOf("@media (prefers-reduced-motion: no-preference) and (not (forced-colors: active))");
  assert.ok(breathStart > 0);
  const breath = motionCss.slice(breathStart, motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(breath, /\.site-shell-main\s*\{[^}]*opacity var\(--snicol-motion-duration-normal\) var\(--snicol-ease-out\)/);
  assert.match(
    breath,
    /html:not\(\.snicol-cms-portal\)\[data-navigating="true"\] \.site-shell-main\s*\{[^}]*opacity:\s*var\(--snicol-nav-dim\);/,
  );
  assert.match(breath, /ease-in-out 150ms/);
  assert.doesNotMatch(breath, /will-change|pointer-events:\s*none|inert/);

  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.doesNotMatch(reduced, /data-navigating|scale\(0\.985\)/);
  assert.match(reduced, /a\[data-ack="true"\][\s\S]*transition:\s*none;/);
  assert.match(
    shellCss,
    /html\[data-navigating="true"\] \.post-row:not\(\[data-pending\]\) \.post-title\s*\{[^}]*view-transition-name:\s*none !important;/,
  );
});

const toTopCss = readFileSync(new URL("../styles/to-top.css", import.meta.url), "utf8");

function readRepo(relative: string) {
  return readFileSync(new URL(`../../../../${relative}`, import.meta.url), "utf8");
}

function setViewportScroll(y: number, height: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: y });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
}

test("back to top is the last shell child on public pages and stays off gated ones", () => {
  render(<SiteShell pathname="/about">{null}</SiteShell>);
  const shell = document.querySelector(".site-shell");
  assert.ok(shell instanceof HTMLElement);
  assert.equal(shell.id, "top");
  assert.equal(shell.getAttribute("tabindex"), "-1");
  assert.equal(shell.lastElementChild?.className, "to-top-rail");
  const link = screen.getByRole("link", { name: "Back to top" });
  assert.equal(link.getAttribute("href"), "#top");
  assert.equal(link.className, "to-top");
  const icon = link.querySelector("svg");
  assert.equal(icon?.localName, "svg");
  assert.equal(icon.getAttribute("aria-hidden"), "true");
  assert.equal(icon.getAttribute("focusable"), "false");
  assert.equal(icon.getAttribute("viewBox"), "0 0 24 24");
  assert.equal(link.getAttribute("role"), null);
  assert.equal(document.querySelector(".to-top-rail")?.getAttribute("role"), null);
  cleanup();

  for (const pathname of ["/", "/blog", "/blog/big-o-notation", "/login", "/portfolio/clabsi", "/design/motion", "/cli", "/administrator", undefined]) {
    render(<SiteShell pathname={pathname}>{null}</SiteShell>);
    assert.ok(document.querySelector(".to-top"), String(pathname));
    cleanup();
  }

  for (const pathname of ["/notes", "/notes/pins", "/journal", "/journal/today", "/admin", "/admin/notes", "/cms", "/cms/collections/posts", "/cms/login"]) {
    render(
      <SiteShell footer={!pathname.startsWith("/cms/collections/")} pathname={pathname}>
        {null}
      </SiteShell>,
    );
    assert.equal(document.querySelector(".to-top"), null, pathname);
    cleanup();
  }
});

test("back to top css follows the frame, the scroll range, and the caps", () => {
  assert.doesNotMatch(toTopCss, /100vw/);
  assert.doesNotMatch(shellCss, /\.to-top/);
  assert.doesNotMatch(readRepo("packages/ui/src/styles/payload-admin.css"), /to-top\.css/);
  assert.match(toTopCss, /\.to-top-rail > \.site-frame/);
  assert.match(toTopCss, /z-index:\s*15;/);
  assert.match(toTopCss, /inline-size:\s*44px;/);
  assert.match(toTopCss, /block-size:\s*44px;/);
  assert.match(toTopCss, /inset:\s*0 0 auto;/);
  assert.match(toTopCss, /block-size:\s*100vh;/);
  assert.match(toTopCss, /block-size:\s*100svh;/);
  assert.match(toTopCss, /--to-top-glyph-inset:\s*10\.75px;/);
  assert.match(
    toTopCss,
    /inset-inline-end:\s*calc\(max\(var\(--site-frame-pad\), env\(safe-area-inset-right, 0px\)\) \+ var\(--to-top-glyph-inset\)\)/,
  );
  assert.match(
    toTopCss,
    /--to-corner-safe-bottom:\s*env\(safe-area-inset-bottom, 0px\);/,
  );
  assert.match(
    toTopCss,
    /--to-corner-block-end:\s*calc\(var\(--site-frame-pad\) \+ var\(--to-top-glyph-inset\) \+ var\(--to-corner-safe-bottom, 0px\)\);/,
  );
  assert.equal(toTopCss.match(/inset-block-end:\s*var\(--to-corner-block-end\);/g)?.length, 1);
  assert.equal(toTopCss.match(/safe-area-inset-bottom/g)?.length, 1);
  assert.doesNotMatch(toTopCss, /@media \(max-width:\s*50rem\)/);
  assert.match(shellCss, /\.site-frame\s*\{[^}]*--site-frame-pad:\s*var\(--snicol-space-6\);/);
  assert.match(
    shellCss,
    /\.site-frame\s*\{[^}]*padding-inline:\s*max\(var\(--site-frame-pad\), env\(safe-area-inset-left, 0px\)\) max\(var\(--site-frame-pad\), env\(safe-area-inset-right, 0px\)\);/,
  );
  const narrowFrame = shellCss.slice(shellCss.indexOf("@media (max-width: 50rem)"));
  assert.match(narrowFrame, /\.site-frame\s*\{[^}]*--site-frame-pad:\s*var\(--snicol-space-4\);/);
  assert.doesNotMatch(narrowFrame, /\.site-frame\s*\{[^}]*padding-inline:/);
  assert.match(toTopCss, /animation-timeline:\s*scroll\(root\)/);
  assert.match(toTopCss, /animation-range:\s*200svh calc\(200svh \+ 48px\)/);
  assert.match(toTopCss, /@supports not \(animation-timeline: scroll\(\)\)/);
  assert.match(toTopCss, /\.to-top\[data-shown="true"\]/);
  assert.doesNotMatch(toTopCss, /translate\s*:/);
  assert.match(toTopCss, /transform:\s*scale\(0\.97\)/);
  assert.match(toTopCss, /outline:\s*2px solid var\(--ring\)/);
  assert.match(toTopCss, /outline-offset:\s*3px/);
  assert.match(toTopCss, /@media print \{\s*\.to-top-rail \{\s*display:\s*none;/);
  assert.match(toTopCss, /background:\s*ButtonFace;/);
  assert.match(toTopCss, /border-color:\s*ButtonText;/);
  const reduced = toTopCss.slice(toTopCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.doesNotMatch(reduced, /translate:\s*0 8px/);
  assert.match(reduced, /animation-range:\s*200svh calc\(200svh \+ 1px\)/);
  assert.match(reduced, /\.to-top:active \{\s*transform:\s*none;/);
  for (const file of [
    "apps/home/src/app/globals.css",
    "apps/portfolio/src/app/globals.css",
    "apps/design/src/app/globals.css",
    "apps/content/src/app/(site)/globals.css",
  ]) {
    assert.match(readRepo(file), /@import "@snicol\/ui\/to-top\.css";/, file);
  }
});

function withRailClientHeight(height: () => number) {
  const proto = Element.prototype;
  const previous = Object.getOwnPropertyDescriptor(proto, "clientHeight");
  Object.defineProperty(proto, "clientHeight", {
    configurable: true,
    get() {
      if (this instanceof Element && this.classList.contains("to-top-rail")) return height();
      if (previous?.get) return previous.get.call(this);
      return 0;
    },
  });
  return () => {
    if (previous) Object.defineProperty(proto, "clientHeight", previous);
  };
}

test("back to top returns focus to the shell and the fallback follows two screens", async () => {
  const user = userEvent.setup();
  const previousCss = (globalThis as { CSS?: unknown }).CSS;
  const originalScroll = window.scrollTo.bind(window);
  const calls: unknown[][] = [];
  let railPx = 660;
  const restoreRail = withRailClientHeight(() => railPx);
  const restoreCss = () => {
    if (previousCss === undefined) delete (globalThis as { CSS?: unknown }).CSS;
    else Object.defineProperty(globalThis, "CSS", { configurable: true, value: previousCss });
  };
  window.scrollTo = ((...args: unknown[]) => {
    calls.push(args);
  }) as typeof window.scrollTo;
  try {
    Object.defineProperty(globalThis, "CSS", {
      configurable: true,
      value: { supports: () => false },
    });
    setViewportScroll(0, 660);
    render(<SiteShell pathname="/about">{null}</SiteShell>);
    const link = screen.getByRole("link", { name: "Back to top" });
    assert.equal(link.getAttribute("data-shown"), null);

    const event = clickLink(link);
    assert.equal(event.defaultPrevented, true);
    assert.equal(window.location.hash, "");
    assert.deepEqual(calls[0], [{ top: 0, behavior: "smooth" }]);
    assert.equal(document.activeElement, document.querySelector(".site-shell"));
    await user.tab();
    assert.equal(document.activeElement, screen.getByRole("link", { name: "Skip to content" }));

    setReducedMotion(true);
    calls.length = 0;
    clickLink(link);
    assert.deepEqual(calls[0], [{ top: 0, behavior: "auto" }]);
    setReducedMotion(false);

    for (const y of [0, 1319]) {
      setViewportScroll(y, 660);
      window.dispatchEvent(new window.Event("resize"));
      assert.equal(link.getAttribute("data-shown"), null, String(y));
    }
    setViewportScroll(1320, 660);
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(link.getAttribute("data-shown"), "true");
    setViewportScroll(0, 660);
    await act(async () => {
      window.dispatchEvent(new window.Event("scroll"));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.equal(link.getAttribute("data-shown"), "false");

    railPx = 480;
    setViewportScroll(959, 900);
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(link.getAttribute("data-shown"), "false");
    setViewportScroll(960, 900);
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(link.getAttribute("data-shown"), "true");
    cleanup();

    Object.defineProperty(globalThis, "CSS", {
      configurable: true,
      value: { supports: (query: string) => query === "animation-timeline: scroll()" },
    });
    setViewportScroll(2000, 660);
    render(<SiteShell pathname="/about">{null}</SiteShell>);
    const supported = screen.getByRole("link", { name: "Back to top" });
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(supported.getAttribute("data-shown"), null);
  } finally {
    window.scrollTo = originalScroll;
    setViewportScroll(0, 768);
    setReducedMotion(false);
    restoreRail();
    restoreCss();
    cleanup();
  }
});
