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

const { render, screen, cleanup, act } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");
const { siteRoutes } = await import("../site-routes");
const { SiteShell } = await import("./site-shell");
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
    assert.equal(footerCurrent.length, 1, activeRoute.id);
    assert.equal(footerCurrent[0]?.getAttribute("href"), activeRoute.path);
    cleanup();
  }

  for (const pathname of ["/admin", "/admin/notes"]) {
    render(
      <SiteShell session={{ kind: "known", signedIn: true }} pathname={pathname}>
        {null}
      </SiteShell>,
    );
    const current = screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page");
    assert.equal(current.length, 1, pathname);
    assert.equal(current[0]?.getAttribute("aria-label"), "Account");
    assert.equal(current[0]?.getAttribute("data-active"), "true");
    assert.equal(current[0]?.getAttribute("data-enter"), null);
    cleanup();
  }

  for (const pathname of ["/", "/administrator", "/admin-console", "/portfolio"]) {
    render(
      <SiteShell session={{ kind: "known", signedIn: true }} pathname={pathname}>
        {null}
      </SiteShell>,
    );
    const account = screen.getByRole("link", { name: "Account" });
    assert.equal(account.getAttribute("aria-current"), null, pathname);
    assert.equal(account.getAttribute("data-active"), null, pathname);
    cleanup();
  }
});

test("the active lamp uses brand-pop on the muted pill at AA contrast", () => {
  assert.match(
    shellCss,
    /\.site-shell-route\[data-active="true"\],\s*\.site-shell-account\[data-active="true"\]\s*\{[^}]*background:\s*var\(--muted\);/,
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

test("the footer lists the site routes, published contacts, and copyright inside the shared frame", () => {
  render(<SiteShell activeSection="home" pathname="/">{null}</SiteShell>);
  assert.equal(document.querySelectorAll(".site-frame").length, 3);
  assert.match(shellCss, /\.site-frame\s*\{[^}]*width:\s*min\(100%,\s*70rem\);/);
  assert.match(shellCss, /\.site-frame\s*\{[^}]*margin-inline:\s*auto;/);
  const footer = screen.getByRole("contentinfo");
  const nav = screen.getByRole("navigation", { name: "Footer" });
  assert.ok(footer.contains(nav));
  assert.deepEqual(
    [...nav.querySelectorAll("a")].map((link) => [link.textContent, link.getAttribute("href")]),
    [
      ["Home", "/"],
      ["Portfolio", "/portfolio"],
      ["Blog", "/blog"],
      ["Design", "/design"],
      ["About", "/about"],
      ["Now", "/now"],
      ["Resume", "/resume"],
    ],
  );
  assert.equal(nav.querySelector('a[href="/"]')?.getAttribute("aria-current"), "page");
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
  const resting = bar.slice(bar.indexOf(".site-shell-bar {"), bar.indexOf(".site-shell-bar:not"));
  assert.match(resting, /background:\s*transparent;/);
  assert.doesNotMatch(resting, /backdrop-filter|box-shadow|color-mix/);
  assert.doesNotMatch(bar, /--snicol-wordmark-accent:\s*var\(--site-shell-sky-ink\)/);
  assert.doesNotMatch(shellCss, /--snicol-bar-frost/);
  const frost = bar.slice(bar.indexOf(".site-shell-bar::before"), bar.indexOf('.site-shell-bar[data-scrolled="true"]::before'));
  assert.match(frost, /opacity:\s*0;/);
  assert.doesNotMatch(frost, /backdrop-filter|box-shadow|linear-gradient/);
  const scrolled = bar.slice(bar.indexOf('.site-shell-bar[data-scrolled="true"]::before'), bar.indexOf("@supports not"));
  assert.match(scrolled, /opacity:\s*0;/);
  assert.match(scrolled, /border:\s*0;/);
  assert.match(scrolled, /outline:\s*none;/);
  assert.match(scrolled, /box-shadow:\s*none;/);
  assert.doesNotMatch(scrolled, /snicol-bar-sheen|box-shadow:\s*inset|mask-image/);
  assert.match(scrolled, /\.site-shell-bar\[data-scrolled="true"\]::before\s*\{[^}]*opacity:\s*0;/);
  assert.doesNotMatch(scrolled, /\.site-shell-bar\[data-scrolled="true"\]::before\s*\{[^}]*linear-gradient/);
  assert.match(scrolled, /\.site-shell-bar::after\s*\{[^}]*top:\s*100%;/);
  assert.match(scrolled, /\.site-shell-bar::after\s*\{[^}]*block-size:\s*var\(--snicol-space-6\);/);
  assert.match(scrolled, /\.site-shell-bar::after\s*\{[^}]*opacity:\s*0;/);
  assert.match(scrolled, /\.site-shell-bar::after\s*\{[^}]*pointer-events:\s*none;/);
  assert.match(
    scrolled,
    /\.site-shell-bar\[data-scrolled="true"\]::after\s*\{[^}]*background:\s*linear-gradient\(\s*to bottom,\s*color-mix\(in srgb, var\(--background\) var\(--snicol-bar-alpha\), transparent\),\s*transparent\s*\);/,
  );
  assert.match(scrolled, /\.site-shell-bar\[data-scrolled="true"\]::after\s*\{[^}]*backdrop-filter:\s*none;/);
  assert.match(scrolled, /\.site-shell-bar\[data-scrolled="true"\]\s*\{[^}]*background:\s*color-mix\(in srgb, var\(--background\) var\(--snicol-bar-alpha\), transparent\);/);
  assert.match(scrolled, /\.site-shell-bar\[data-scrolled="true"\]\s*\{[^}]*-webkit-backdrop-filter:\s*blur\(var\(--snicol-bar-blur\)\) saturate\(var\(--snicol-bar-saturate\)\);/);
  assert.match(scrolled, /\.site-shell-bar\[data-scrolled="true"\]\s*\{[^}]*backdrop-filter:\s*blur\(var\(--snicol-bar-blur\)\) saturate\(var\(--snicol-bar-saturate\)\);/);
  assert.match(shellCss, /block-size:\s*var\(--snicol-bar-height\);/);
  assert.match(tokenCss, /--snicol-bar-height:\s*4rem;/);
  assert.match(bar, /@supports not \(\(-webkit-backdrop-filter: blur\(1px\)\) or \(backdrop-filter: blur\(1px\)\)\)/);
  assert.match(bar, /@supports not \(\(-webkit-backdrop-filter: blur\(1px\)\) or \(backdrop-filter: blur\(1px\)\)\)[\s\S]*color-mix\(in srgb, var\(--background\) 92%, transparent\)/);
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
  assert.match(motionCss, /\.site-shell-bar::before\s*\{[^}]*transition:\s*opacity 180ms/);
  const fade = motionCss.slice(motionCss.indexOf('.site-shell-bar[data-frost-ready="true"]'), motionCss.indexOf("html:active-view-transition"));
  assert.match(fade, /transition-property:\s*background-color, backdrop-filter, -webkit-backdrop-filter;/);
  assert.match(fade, /transition-property:\s*opacity;/);
  assert.match(fade, /transition-duration:\s*var\(--snicol-duration-enter\);/);
  assert.match(fade, /transition-timing-function:\s*var\(--snicol-ease-out\);/);
  assert.doesNotMatch(fade, /border|box-shadow|outline/);
  assert.match(motionCss, /html:active-view-transition \.site-shell-bar\s*\{[^}]*transition:\s*none;/);
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.site-shell-bar::before\s*\{[^}]*transition:\s*none;/);
  assert.match(reduced, /\.site-shell-bar\[data-frost-ready="true"\]\s*\{[^}]*transition:\s*none;/);
  assert.match(shellCss, /@media \(max-width: 50rem\)[\s\S]*\.site-shell-nav\s*\{[^}]*display:\s*none;/);
});

test("the bar arms its fade on the second frame after the first scroll state", async () => {
  const shellSource = readFileSync(new URL("./site-shell.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(shellSource, /offsetWidth/);
  assert.match(
    shellSource,
    /armFrame = requestAnimationFrame\(\(\) => \{\s*bar\.dataset\.frostReady = "true";/,
  );
  assert.match(
    shellSource,
    /bar\.style\.transition = "none";\s*cancelAnimationFrame\(disarmFrame\);\s*disarmFrame = requestAnimationFrame\(\(\) => \{\s*disarmFrame = requestAnimationFrame\(\(\) => \{\s*bar\.style\.transition = "";/,
  );

  render(<SiteShell activeSection="home">{null}</SiteShell>);
  const bar = document.querySelector(".site-shell-bar");
  assert.ok(bar instanceof HTMLElement);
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
  assert.equal(document.getElementById(menuId)?.getAttribute("aria-label"), "Site menu");
  assert.equal(screen.queryByRole("navigation", { name: "Site menu" }), null);

  await user.click(button);
  const menu = screen.getByRole("navigation", { name: "Site menu" });
  assert.equal(button.getAttribute("aria-expanded"), "true");
  assert.equal(menu.id, menuId);
  assert.equal(document.activeElement, menu.querySelector("a"));
  const hrefs = [...menu.querySelectorAll("a")].map((link) => link.getAttribute("href"));
  assert.deepEqual(hrefs, ["/", "/portfolio", "/blog", "/design", "/about", "/now", "/resume", "/login"]);
  assert.equal(hrefs.includes("/admin"), false);
  assert.equal(menu.querySelector('a[href="/"]')?.getAttribute("aria-current"), "page");
  assert.equal(screen.queryByRole("link", { name: "Admin" }), null);
  assert.equal(screen.queryByRole("link", { name: "Account" }), null);
  assert.equal(screen.queryByRole("button", { name: "Sign out" }), null);
  cleanup();

  render(
    <SiteShell menuItems={[{ href: "/admin", label: "Admin" }]}>
      {null}
    </SiteShell>,
  );
  await user.click(screen.getByRole("button", { name: "Open menu" }));
  const withExtra = screen.getByRole("navigation", { name: "Site menu" });
  assert.deepEqual(
    [...withExtra.querySelectorAll("a")].map((link) => link.getAttribute("href")),
    ["/", "/portfolio", "/blog", "/design", "/about", "/now", "/resume", "/admin", "/login"],
  );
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

test("a known signed-in session shows Account and Sign out, and hides Sign in", async () => {
  const user = userEvent.setup();
  let fetched = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetched = true;
    throw new Error("Home already knows the session");
  }) as typeof fetch;

  try {
    render(
      <SiteShell session={{ kind: "known", signedIn: true }} menuItems={[{ href: "/admin", label: "Admin" }]}>
        {null}
      </SiteShell>,
    );
    const account = screen.getByRole("link", { name: "Account" });
    const theme = screen.getByRole("button", { name: /theme/i });
    assert.equal(account.getAttribute("href"), "/admin");
    assert.equal(account.getAttribute("data-enter"), null);
    assert.equal(account.classList.contains("site-shell-icon-button"), true);
    assert.equal(theme.classList.contains("site-shell-icon-button"), true);
    assert.equal(screen.queryByRole("link", { name: "Sign in" }), null);
    assert.equal(screen.queryByRole("button", { name: "Sign out" }), null);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("navigation", { name: "Site menu" });
    const hrefs = [...menu.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    assert.deepEqual(hrefs, ["/", "/portfolio", "/blog", "/design", "/about", "/now", "/resume", "/admin"]);
    assert.equal(hrefs.includes("/login"), false);
    const signOut = screen.getByRole("button", { name: "Sign out" }).closest("form");
    assert.equal(signOut?.getAttribute("action"), "/logout");
    assert.equal(signOut?.getAttribute("method"), "post");
    assert.equal(menu.querySelector(".site-shell-menu-sign-in button")?.textContent, "Sign out");
    assert.equal(fetched, false);
  } finally {
    globalThis.fetch = originalFetch;
    cleanup();
  }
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
    assert.equal(screen.queryByRole("link", { name: "Account" }), null);
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    assert.equal(screen.getByRole("link", { name: "Sign in" }).getAttribute("href"), "/login");
    assert.equal(screen.queryByRole("button", { name: "Sign out" }), null);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, "/api/session");
    assert.equal(calls[0]?.credentials, "same-origin");
    assert.equal(calls[0]?.cache, "no-store");

    await act(async () => {
      respond(Response.json({ signedIn: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const account = screen.getByRole("link", { name: "Account" });
    assert.equal(account.getAttribute("href"), "/admin");
    assert.equal(account.getAttribute("data-enter"), "true");
    assert.match(
      motionCss,
      /\.site-shell-account\[data-enter="true"\]\s*\{[^}]*var\(--snicol-duration-enter\)/,
    );
    const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
    assert.match(reduced, /\.site-shell-account\[data-enter="true"\]\s*\{[^}]*animation:\s*none;/);
    assert.match(reduced, /\.site-shell-account\[data-enter="true"\]\s*\{[^}]*transition:\s*none;/);
    assert.equal(screen.queryByRole("link", { name: "Sign in" }), null);
    const signOut = screen.getByRole("button", { name: "Sign out" }).closest("form");
    assert.equal(signOut?.getAttribute("action"), "/logout");
    assert.equal(signOut?.getAttribute("method"), "post");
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
  assert.match(reduced, /html\[data-wordmark-play\] \.site-shell-mark\s*\{[^}]*opacity:\s*1;/);
  assert.match(backdropCss, /--sky-top:\s*color-mix\(in srgb, var\(--brand-sun\) 42%/);
  assert.match(backdropCss, /\.site-backdrop-edge\[data-edge="top"\]\s*\{[^}]*height:\s*var\(--snicol-scene-height\);/);
  assert.doesNotMatch(backdropCss, /height:\s*13\.75rem/);
  assert.match(tokenCss, /--snicol-scene-height:\s*13\.75rem;/);
  assert.match(motionCss, /transition-duration:\s*750ms;/);
  assert.match(reduced, /\.site-backdrop-edge\[data-edge="top"\][\s\S]*transition:\s*none;/);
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
  const lizard = document.querySelector(".site-backdrop-lizard");
  assert.equal(lizard?.getAttribute("aria-hidden"), "true");
  assert.equal(lizard?.parentElement, document.querySelector(".site-backdrop-divider"));
  assert.equal(svg.contains(lizard), false);
  assert.notEqual(lizard?.getAttribute("preserveAspectRatio"), "none");
  const lizardCommands = lizard?.querySelector("path")?.getAttribute("d")?.match(/[A-Za-z]/g) ?? [];
  assert.ok(lizardCommands.length > 0 && lizardCommands.length <= 12, `lizard uses ${lizardCommands.length} commands`);
  assert.match(backdropCss, /\.site-backdrop-lizard\s*\{[^}]*width:\s*1\.25rem;/);
  assert.match(backdropCss, /\.site-backdrop-lizard\s*\{[^}]*fill:\s*var\(--backdrop-bird\);/);
  assert.match(backdropCss, /@media \(min-width: 80rem\)\s*\{[^}]*\.site-backdrop-lizard\s*\{[^}]*width:\s*1\.75rem;/);
  assert.match(backdropCss, /@media print[\s\S]*\.site-backdrop-lizard\s*\{[^}]*display:\s*none;/);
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
  const comGo = play.slice(play.indexOf("html[data-wordmark-go] .site-shell-mark .site-shell-wordmark-com"));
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
  assert.match(reduced, /html\[data-wordmark-play\] \.site-shell-mark\s*\{[^}]*opacity:\s*1;/);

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
      assert.equal(screen.queryByRole("link", { name: "Account" }), null);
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
  assert.match(shellCss, /@media \(prefers-reduced-motion: no-preference\) \{\s*@view-transition \{\s*navigation: auto;\s*\}/);
  assert.doesNotMatch(tokenCss, /@view-transition/);
  assert.doesNotMatch(motionCss, /@view-transition/);
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /::view-transition-group\(\*\),\s*::view-transition-old\(\*\),\s*::view-transition-new\(\*\)\s*\{[^}]*animation:\s*none;/);
  assert.match(shellCss, /::view-transition-old\(root\)\s*\{[^}]*var\(--snicol-duration-color-enter\)/);
  assert.match(shellCss, /::view-transition-new\(root\)\s*\{[^}]*var\(--snicol-duration-enter\)/);
  assert.match(shellCss, /::view-transition-group\(\*\.post-title\)\s*\{[^}]*var\(--snicol-duration-spring\)/);
  assert.match(shellCss, /::view-transition-group\(\*\.post-title\)\s*\{[^}]*var\(--snicol-ease-out\)/);
  assert.doesNotMatch(shellCss, /::view-transition-group\(\*\.post-title\)\s*\{[^}]*snicol-ease-spring/);
});
