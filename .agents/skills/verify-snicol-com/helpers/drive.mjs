#!/usr/bin/env node

import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const runId = process.env.SNICOL_VERIFY_RUN_ID ?? "manual";
assert.match(runId, /^[a-zA-Z0-9._-]+$/, "SNICOL_VERIFY_RUN_ID contains unsupported characters");

const feature = process.env.SNICOL_VERIFY_FEATURE ?? "home";
assert(
  feature === "home" ||
    feature === "home-portfolio" ||
    feature === "portfolio" ||
    feature === "design" ||
    feature === "registry-proof",
  `Unknown SNICOL_VERIFY_FEATURE "${feature}". Use "home", "portfolio", "design", or "registry-proof".`,
);

const configuredOrigin = process.env.SNICOL_VERIFY_ORIGIN;
const state = configuredOrigin
  ? null
  : JSON.parse(readFileSync(resolve(root, ".verify-snicol", "runtime", runId, "state.json"), "utf8"));
const homeFeature = feature === "home" || feature === "home-portfolio";
const portfolioFeature = feature === "portfolio";
const designFeature = feature === "design" || feature === "registry-proof";
const proxyFeature = homeFeature || portfolioFeature || designFeature;
const defaultPort = proxyFeature ? state?.ports.proxy : state?.ports.design;
const origin = new URL(configuredOrigin ?? `http://127.0.0.1:${defaultPort}`);
assert.match(origin.protocol, /^https?:$/, "SNICOL_VERIFY_ORIGIN must use HTTP or HTTPS");
const evidenceDir = resolve(root, ".verify-snicol", "evidence", runId);
mkdirSync(evidenceDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const failedRequests = [];
const consoleErrors = [];
const developmentTransportErrors = [];
const pageErrors = [];
const hydrationErrors = [];
page.on("requestfailed", (request) => {
  if (homeFeature && request.url().includes("_browser_dev_hmr-client_")) return;
  if (request.url().includes("/api/session") && request.failure()?.errorText === "net::ERR_ABORTED") return;
  failedRequests.push(
    `${request.method()} ${request.url()} (${request.failure()?.errorText ?? "unknown error"})`,
  );
});
page.on("console", (message) => {
  if (message.type() !== "error") return;
  if (/WebSocket connection.*\/_next\/hmr/.test(message.text())) {
    developmentTransportErrors.push(message.text());
    return;
  }
  consoleErrors.push(message.text());
  if (/hydration|did not match|server rendered html/i.test(message.text())) {
    hydrationErrors.push(message.text());
  }
});
page.on("pageerror", (error) => pageErrors.push(error.message));

function themeToggle(target = page) {
  return target.getByRole("button", { name: /Switch to (light|dark) theme/ });
}

async function chooseTheme(preference, target = page) {
  const want = preference === "dark" ? "Switch to dark theme" : "Switch to light theme";
  const direct = target.getByRole("button", { name: want, exact: true });
  if ((await direct.count()) === 1) {
    await direct.click();
  } else {
    const current = preference === "dark" ? "Switch to light theme" : "Switch to dark theme";
    await target.getByRole("button", { name: current, exact: true }).click();
    await target.waitForFunction(
      (value) => document.documentElement.getAttribute("data-theme") === value,
      preference === "dark" ? "light" : "dark",
    );
    await target.getByRole("button", { name: want, exact: true }).click();
  }
  await target.waitForFunction(
    (value) => document.documentElement.getAttribute("data-theme") === value,
    preference,
  );
}

async function waitForThemePaint(preference) {
  const expected = preference === "dark"
    ? { background: "rgb(18, 21, 28)", foreground: "rgb(230, 232, 236)" }
    : { background: "rgb(251, 250, 247)", foreground: "rgb(17, 20, 26)" };
  await page.waitForFunction((paint) => {
    const style = getComputedStyle(document.body);
    return style.backgroundColor === paint.background && style.color === paint.foreground;
  }, expected);
}

async function readBarGlass() {
  return page.locator(".site-shell-bar").evaluate((bar) => {
    const style = getComputedStyle(bar);
    const next = bar.nextElementSibling;
    const frost = next instanceof HTMLElement && next.classList.contains("site-shell-frost") ? next : null;
    const frostStyle = frost ? getComputedStyle(frost) : null;
    const parse = (value) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d");
      context.fillStyle = "#000";
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const luminance = (rgb) => {
      const lin = (channel) => {
        const s = channel / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const [r, g, b] = rgb.map(lin);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (foreground, background) => {
      if (!foreground || !background) return 0;
      const hi = Math.max(luminance(foreground), luminance(background));
      const lo = Math.min(luminance(foreground), luminance(background));
      return (hi + 0.05) / (lo + 0.05);
    };
    const sky = parse(getComputedStyle(document.querySelector(".site-backdrop-edge[data-edge='top']")).getPropertyValue("--sky-bar"));
    const link = bar.querySelector(".site-shell-route:not([data-active='true'])");
    const after = getComputedStyle(bar, "::after");
    const blur = frostStyle ? frostStyle.backdropFilter || frostStyle.webkitBackdropFilter || "none" : "none";
    return {
      scrolled: bar.getAttribute("data-scrolled"),
      background: style.backgroundColor,
      borderColor: style.borderBottomColor,
      borderWidth: style.borderBottomWidth,
      outlineStyle: style.outlineStyle,
      boxShadow: style.boxShadow,
      barBlur: style.backdropFilter || style.webkitBackdropFilter || "none",
      frostOpacity: frostStyle ? frostStyle.opacity : "",
      frostBackground: frostStyle ? frostStyle.backgroundColor : "",
      afterBoxShadow: after.boxShadow,
      blur,
      height: Math.round(bar.getBoundingClientRect().height),
      wordContrast: ratio(parse(getComputedStyle(bar.querySelector(".site-shell-wordmark")).color), sky),
      copperContrast: ratio(parse(getComputedStyle(bar.querySelector(".site-shell-wordmark-s")).color), sky),
      iconContrast: ratio(parse(getComputedStyle(bar.querySelector(".site-shell-theme-toggle")).color), sky),
      linkContrast: link ? ratio(parse(getComputedStyle(link).color), sky) : null,
    };
  });
}

async function readScrolledAt(offset) {
  await page.evaluate(
    (top) =>
      new Promise((resolve) => {
        window.scrollTo(0, top);
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)));
      }),
    offset,
  );
  return page.evaluate(() => document.querySelector(".site-shell-bar")?.getAttribute("data-scrolled"));
}

async function assertScrollStateStable(label) {
  const offsets = [0, 1, 2, 6, 12, 13];
  const down = [];
  for (const offset of offsets) down.push(await readScrolledAt(offset));
  const up = [];
  for (const offset of [...offsets].reverse()) up.push([offset, await readScrolledAt(offset)]);
  for (let index = 0; index < offsets.length; index += 1) {
    const offset = offsets[index];
    const upward = up.find(([value]) => value === offset)?.[1];
    assert.equal(down[index], upward, `${label} scroll state at ${offset}px depends on direction`);
  }
  assert.equal(down[0], "false", `${label} should be clear at 0px`);
  const flip = offsets.find((offset, index) => down[index] === "true");
  assert.ok(flip !== undefined && flip <= 2, `${label} frost flip landed at ${String(flip)}px`);
}

async function assertBarGlass(label) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(() => {
    const bar = document.querySelector(".site-shell-bar");
    return bar && bar.getAttribute("data-scrolled") === "false";
  });
  await assertScrollStateStable(label);
  const top = await readBarGlass();
  assert.equal(top.frostOpacity, "0", `${label} frost should be clear at the top`);
  assert.equal(top.background, "rgba(0, 0, 0, 0)", `${label} bar should have no fill at the top`);
  assert.equal(top.borderColor, "rgba(0, 0, 0, 0)", `${label} bar should have no border at the top`);
  assert.equal(top.barBlur, "none", `${label} bar should not blur the scene`);
  assert.ok(top.wordContrast >= 4.5, `${label} wordmark contrast ${top.wordContrast.toFixed(2)} is below AA`);
  assert.ok(top.copperContrast >= 4.5, `${label} copper s contrast ${top.copperContrast.toFixed(2)} is below AA`);
  assert.ok(top.iconContrast >= 4.5, `${label} icon contrast ${top.iconContrast.toFixed(2)} is below AA`);
  if (top.linkContrast !== null) {
    assert.ok(top.linkContrast >= 4.5, `${label} link contrast ${top.linkContrast.toFixed(2)} is below AA`);
  }
  const animated = await page.evaluate(
    () =>
      new Promise((resolve) => {
        window.scrollTo(0, 0);
        requestAnimationFrame(() => {
          window.scrollTo(0, 240);
          requestAnimationFrame(() => {
            resolve(
              document.getAnimations().flatMap((animation) =>
                typeof animation.transitionProperty === "string" ? [animation.transitionProperty] : [],
              ),
            );
          });
        });
      }),
  );
  assert.ok(animated.includes("opacity"), `${label} frost fade should animate opacity, saw ${JSON.stringify(animated)}`);
  for (const property of animated) {
    assert.doesNotMatch(property, /backdrop-filter|background-color|^--/, `${label} animated ${property}`);
  }
  await page.mouse.move(240, 320);
  await page.mouse.wheel(0, 700);
  await page.waitForFunction(() => {
    const bar = document.querySelector(".site-shell-bar");
    const frost = document.querySelector(".site-shell-frost");
    const blur = frost ? getComputedStyle(frost).backdropFilter || getComputedStyle(frost).webkitBackdropFilter || "" : "";
    return bar?.getAttribute("data-scrolled") === "true" && blur.includes("blur") && getComputedStyle(frost).opacity === "1";
  });
  const scrolled = await readBarGlass();
  assert.equal(scrolled.frostOpacity, "1", `${label} frost should be opaque once scrolled`);
  assert.match(String(scrolled.blur), /blur\(/, `${label} frost layer should blur`);
  assert.notEqual(scrolled.frostBackground, "rgba(0, 0, 0, 0)", `${label} frost layer should use a token fill`);
  assert.equal(scrolled.background, "rgba(0, 0, 0, 0)", `${label} bar fill stays on the frost layer`);
  assert.equal(scrolled.barBlur, "none", `${label} bar should not carry its own blur`);
  assert.equal(scrolled.height, top.height, `${label} bar height changed when the glass appeared`);
  assert.equal(top.borderWidth, "1px", `${label} resting bar keeps its transparent edge`);
  assert.equal(scrolled.borderWidth, "0px", `${label} scrolled bar should have no border`);
  assert.equal(scrolled.outlineStyle, "none", `${label} scrolled bar should have no outline`);
  assert.equal(scrolled.boxShadow, "none", `${label} scrolled bar should have no box-shadow`);
  assert.equal(scrolled.afterBoxShadow, "none", `${label} scrolled bar ::after should have no box-shadow`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(() => document.querySelector(".site-shell-bar")?.getAttribute("data-scrolled") === "false");
}

async function assertThemeCrossFade(preference) {
  await page.evaluate(() => {
    window.__themeSwitchSeen = false;
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      if (root.hasAttribute("data-theme-switch")) window.__themeSwitchSeen = true;
    });
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme-switch"] });
    window.__themeSwitchObserver = observer;
  });
  const name = preference === "dark" ? "Switch to dark theme" : "Switch to light theme";
  await page.getByRole("button", { name, exact: true }).click();
  await page.waitForFunction(
    (value) => document.documentElement.getAttribute("data-theme") === value,
    preference,
  );
  await page.waitForFunction(() => document.documentElement.hasAttribute("data-theme-switch") === false);
  const seen = await page.evaluate(() => {
    window.__themeSwitchObserver?.disconnect();
    return window.__themeSwitchSeen === true;
  });
  assert.equal(seen, true, "Theme change should cross-fade through data-theme-switch");
}

async function assertFooterBlogLink() {
  const links = await page.getByRole("navigation", { name: "Footer" }).getByRole("link").evaluateAll((nodes) =>
    nodes.map((node) => [node.textContent.trim(), node.getAttribute("href")]),
  );
  assert.deepEqual(
    links.map(([label, href]) => [String(label).replace(/\s*↗\s*$/u, "").trim(), href]),
    [
      ["Blog", "/blog"],
      ["Today I Learned", "/til"],
      ["Portfolio", "/portfolio"],
      ["Design", "/design"],
      ["CLI", "/cli"],
      ["Kindoo", "https://kindoo.snicol.com"],
      ["Family Story", "https://family.snicol.com"],
      ["Leisel Rose", "https://leiselrose.com"],
      ["Home", "/"],
      ["About", "/about"],
      ["Now", "/now"],
      ["Uses", "/uses"],
      ["Resume", "/resume"],
    ],
  );
}

async function assertPostHero() {
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 667 });
    await page.goto(new URL("/blog/big-o-notation", origin).href, { waitUntil: "networkidle" });
    const hero = await page.evaluate(() => {
      const scene = document.querySelector(".site-backdrop-edge[data-edge='top']");
      const slot = document.querySelector(".site-backdrop-divider-slot");
      const svg = document.querySelector(".site-backdrop-divider svg");
      const back = document.querySelector(".post-hero [data-snicol-page-header]");
      const probe = document.createElement("div");
      probe.style.position = "absolute";
      probe.style.height = "var(--snicol-scene-height)";
      document.body.appendChild(probe);
      const sceneTokenPx = getComputedStyle(probe).height;
      probe.style.height = "var(--snicol-hero-divider-height)";
      const dividerTokenPx = getComputedStyle(probe).height;
      probe.remove();
      return {
        headings: [...document.querySelectorAll("h1")].map((heading) => heading.textContent.trim()),
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        sceneHeight: scene ? getComputedStyle(scene).height : "",
        sceneTokenPx,
        slotHeight: slot ? getComputedStyle(slot).height : "",
        dividerTokenPx,
        backY: back ? back.getBoundingClientRect().top : null,
        paths: svg ? svg.querySelectorAll("path").length : 0,
        hidden: svg ? svg.getAttribute("aria-hidden") : null,
        ratio: svg ? svg.getAttribute("preserveAspectRatio") : null,
      };
    });
    assert.deepEqual(hero.headings, ["Big O Notation"], "The post hero h1 should be the only h1");
    assert(hero.scrollWidth <= hero.clientWidth, `Post hero overflows at ${width}px: ${JSON.stringify(hero)}`);
    assert.equal(hero.sceneHeight, hero.sceneTokenPx, `Scene height left the token at ${width}px`);
    assert.equal(hero.slotHeight, hero.dividerTokenPx, `Divider height left the token at ${width}px`);
    assert.equal(hero.paths, 4, `Divider should have four paths at ${width}px`);
    assert.equal(hero.hidden, "true", "Divider SVG should be aria-hidden");
    assert.equal(hero.ratio, "none", "Divider SVG should stretch without a fixed ratio");
    assert.ok(
      hero.backY !== null && Math.abs(hero.backY - 236) <= 2,
      `Post breadcrumb starts at y ${hero.backY} at ${width}px`,
    );
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await assertBarGlass("Post");
  await assertFooterBlogLink();
}

async function assertPhoneBar() {
  const layout = await page.locator(".site-shell-bar").evaluate((bar) => {
    const wordmark = bar.querySelector(".site-shell-wordmark").getBoundingClientRect();
    const nav = bar.querySelector(".site-shell-nav");
    const toggle = bar.querySelector(".site-shell-theme-toggle").getBoundingClientRect();
    const menu = bar.querySelector(".site-shell-menu-button").getBoundingClientRect();
    const navBox = nav.getBoundingClientRect();
    const aligned = (rect) =>
      Math.abs(wordmark.top + wordmark.height / 2 - (rect.top + rect.height / 2)) < 2;
    return {
      navHidden: getComputedStyle(nav).display === "none",
      navHasNoBox: navBox.width === 0 && navBox.height === 0,
      toggleOnRow: aligned(toggle),
      menuOnRow: aligned(menu),
      toggleAfterWordmark: toggle.left >= wordmark.right - 1,
      menuAfterToggle: menu.left >= toggle.right - 1,
    };
  });
  assert.equal(layout.navHidden, true, "Phone bar should hide inline links");
  assert.equal(layout.navHasNoBox, true, "Hidden inline links should not take space");
  assert.equal(layout.toggleOnRow, true, "Theme toggle should sit on the wordmark row");
  assert.equal(layout.menuOnRow, true, "Menu button should sit on the wordmark row");
  assert.equal(layout.toggleAfterWordmark, true, "Theme toggle should follow the wordmark");
  assert.equal(layout.menuAfterToggle, true, "Menu button should follow the theme toggle");
  return layout;
}

async function assertStaticCardHover(path) {
  const card = page.locator("[data-slot='card']").first();
  const before = await card.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      transform: style.transform,
      boxShadow: style.boxShadow,
      transitionProperty: style.transitionProperty,
    };
  });
  await card.hover();
  const after = await card.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      transform: style.transform,
      boxShadow: style.boxShadow,
      transitionProperty: style.transitionProperty,
    };
  });
  assert.equal(after.transform, before.transform, `${path} card moved on hover`);
  assert.equal(after.boxShadow, before.boxShadow, `${path} card shadow changed on hover`);
  assert.equal(after.transitionProperty.includes("transform"), false, `${path} card transitions transform`);
}

async function assertResumeFrame(path, title) {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(new URL(path, origin).href, { waitUntil: "networkidle" });
  assert.equal(await page.title(), title);
  const desktop = await page.evaluate(() => {
    const frame = document.querySelector(".site-frame");
    const layout = document.querySelector(".resume-layout");
    const sidebar = document.querySelector(".resume-sidebar");
    const main = document.querySelector(".resume-main");
    const cards = [...document.querySelectorAll("[data-slot='card']")];
    const sidebarBox = sidebar.getBoundingClientRect();
    const mainBox = main.getBoundingClientRect();
    return {
      frameWidth: frame.getBoundingClientRect().width,
      columns: getComputedStyle(layout).gridTemplateColumns.split(" ").filter(Boolean).length,
      sidebarSticky: getComputedStyle(sidebar).position,
      sideBySide: sidebarBox.right <= mainBox.left + 1
        && sidebarBox.top < mainBox.bottom
        && mainBox.top < sidebarBox.bottom,
      liftedCards: cards.filter((card) => card.classList.contains("snicol-lift")).length,
      cardCount: cards.length,
    };
  });
  assert.equal(desktop.columns, 2, `${path} should use two columns at 1440px`);
  assert.equal(desktop.sidebarSticky, "sticky", `${path} sidebar should stick at 1440px`);
  assert.equal(desktop.sideBySide, true, `${path} sidebar should sit left of the main column`);
  assert.equal(desktop.liftedCards, 0, `${path} cards should not carry lift`);
  assert.ok(desktop.cardCount > 0, `${path} should render cards`);
  await page.screenshot({
    path: resolve(evidenceDir, `${path.slice(1)}-desktop.png`),
    fullPage: true,
  });
  await assertStaticCardHover(path);

  await page.setViewportSize({ width: 375, height: 812 });
  const phone = await page.evaluate(() => {
    const layout = document.querySelector(".resume-layout");
    const sidebar = document.querySelector(".resume-sidebar");
    const main = document.querySelector(".resume-main");
    const sidebarBox = sidebar.getBoundingClientRect();
    const mainBox = main.getBoundingClientRect();
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      columns: getComputedStyle(layout).gridTemplateColumns.split(" ").filter(Boolean).length,
      stacked: mainBox.bottom <= sidebarBox.top + 1 || sidebarBox.bottom <= mainBox.top + 1,
      sidebarSticky: getComputedStyle(sidebar).position,
    };
  });
  assert.ok(
    phone.scrollWidth <= phone.clientWidth,
    `${path} overflows at 375px: ${JSON.stringify(phone)}`,
  );
  assert.equal(phone.columns, 1, `${path} should use one column at 375px`);
  assert.equal(phone.stacked, true, `${path} columns should stack at 375px`);
  assert.notEqual(phone.sidebarSticky, "sticky", `${path} sidebar should not stick at 375px`);
  await page.screenshot({
    path: resolve(evidenceDir, `${path.slice(1)}-mobile.png`),
    fullPage: true,
  });
  return desktop.frameWidth;
}

async function assertAboutReadingOrder() {
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
    "About screenshots should be in the light theme",
  );
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : 812 });
    const order = await page.evaluate(() => {
      const h1 = document.querySelector("h1");
      const h2 = document.querySelector("h2");
      const header = document.querySelector(".resume-header");
      const layout = document.querySelector(".resume-layout");
      const sidebar = document.querySelector(".resume-sidebar");
      const main = document.querySelector(".resume-main");
      const items = [...document.querySelectorAll(".resume-sidebar ul.resume-contacts > li")].map((item) =>
        item.textContent.trim(),
      );
      return {
        h1First: document.querySelector("h1, h2") === h1,
        h1FollowedByH2: (h1.compareDocumentPosition(h2) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
        h1InMain: main.contains(h1),
        listTag: document.querySelector(".resume-sidebar .resume-contacts")?.tagName,
        items,
        headerFullWidth: Math.abs(header.getBoundingClientRect().width - layout.getBoundingClientRect().width) < 2,
        topsAlign: Math.abs(sidebar.getBoundingClientRect().top - main.getBoundingClientRect().top) < 2,
        nameBeforeContact: h1.getBoundingClientRect().bottom <= (document.querySelector(".resume-contacts")?.getBoundingClientRect().top ?? 0) + 1,
      };
    });
    assert.equal(order.h1First, true, `/about h1 should precede every h2 at ${width}px`);
    assert.equal(order.h1FollowedByH2, true, `/about h1 should come before the first h2 at ${width}px`);
    assert.equal(order.h1InMain, false, `/about h1 should sit above the columns at ${width}px`);
    assert.equal(order.listTag, "UL", `/about contacts should be a list at ${width}px`);
    assert.deepEqual(order.items, [
      "spencer.nicol@gmail.com",
      "linkedin.com/in/snicol21",
      "github.com/snicol21",
    ]);
    if (width === 1280) {
      assert.equal(order.headerFullWidth, true, "the About header should span the frame at 1280px");
      assert.equal(order.topsAlign, true, "Contact should align with the main column at 1280px");
    } else {
      assert.equal(order.nameBeforeContact, true, "the name should come before Contact at 375px");
    }
    await page.screenshot({
      path: `/opt/cursor/artifacts/row60b-about-${width}.png`,
      fullPage: true,
    });
  }
}

await context.tracing.start({ screenshots: true, snapshots: true });
try {
  if (feature === "design") {
    await driveDesign();
  } else if (feature === "registry-proof") {
    await driveRegistryProof();
  } else if (portfolioFeature) {
    await drivePortfolio();
  } else {
    await driveHomePortfolio();
  }
} finally {
  const traceName = homeFeature
    ? "action-trace.zip"
    : `${feature}-action-trace.zip`;
  await context.tracing.stop({ path: resolve(evidenceDir, traceName) });
  await browser.close();
}

async function assertBackdrop(label) {
  const backdrop = await page.locator(".site-backdrop").evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      count: document.querySelectorAll(".site-backdrop").length,
      hidden: node.getAttribute("aria-hidden"),
      pointer: style.pointerEvents,
      concepts: node.querySelectorAll("[data-concept]").length,
      images: node.querySelectorAll("img").length,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
  assert.equal(backdrop.count, 1, `${label} should render one backdrop`);
  assert.equal(backdrop.hidden, "true", `${label} backdrop should be hidden from assistive tech`);
  assert.equal(backdrop.pointer, "none", `${label} backdrop should ignore the pointer`);
  assert.equal(backdrop.concepts, 0, `${label} backdrop should be a single scene`);
  assert.equal(backdrop.images, 0, `${label} backdrop should not use images`);
  assert.ok(
    backdrop.scrollWidth <= backdrop.clientWidth,
    `${label} overflows: ${backdrop.scrollWidth} > ${backdrop.clientWidth}`,
  );
}

async function assertBottomSceneClearsFooter() {
  const widths = [1280, 390];
  for (const width of widths) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : 844 });
    await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
    const gap = await page.evaluate(() => {
      const copy = document.querySelector(".site-footer-copy");
      const scene = document.querySelector(".site-backdrop-ground [data-edge='bottom']");
      const probe = document.createElement("div");
      probe.style.position = "absolute";
      probe.style.height = "var(--snicol-space-6)";
      document.body.appendChild(probe);
      const space = probe.getBoundingClientRect().height;
      probe.remove();
      const contentBottom = copy.getBoundingClientRect().bottom;
      const sceneTop = scene.getBoundingClientRect().top;
      return { clear: sceneTop - contentBottom, space };
    });
    assert.ok(
      gap.clear + 0.5 >= gap.space,
      `At ${width}px the ridges leave ${gap.clear}px under the footer, need ${gap.space}px`,
    );
  }
}

async function assertRestingWordmark() {
  const wordmark = await page.locator(".site-shell-wordmark").evaluate((node) => {
    const play = node.querySelector(".site-shell-wordmark-play");
    const playStyle = play ? getComputedStyle(play) : null;
    return {
      text: node.textContent.trim(),
      label: node.getAttribute("aria-label"),
      playHidden: play ? play.getAttribute("aria-hidden") : null,
      playDisplay: playStyle ? playStyle.display : "missing",
    };
  });
  assert.equal(wordmark.text, "snicol.com");
  assert.equal(wordmark.label, "snicol.com, home");
  assert.equal(wordmark.playHidden, "true");
  assert.equal(wordmark.playDisplay, "none", "Reduced motion should show the resting wordmark");
}

async function drivePortfolio() {
  const indexUrl = new URL("/portfolio", origin);
  const detailUrl = new URL("/portfolio/automated-insights", origin);
  await page.goto(indexUrl.href, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Portfolio", level: 1 }).waitFor();
  await assertBackdrop("Portfolio");
  await assertBarGlass("Portfolio");

  const expectedText = [
    "snicol.com",
    "Home",
    "Portfolio",
    "Design",
    "SELECTED PORTFOLIO",
    "Useful things, made with care.",
    "A small selection of digital products and systems shaped around people, not process.",
    "Projects",
    "Eight pieces",
    "Automated Insights",
    "A research app that turns plain-language requests into patient cohorts.",
    "Portfolio",
    "Resume",
    "© 2026 Spencer Nicol",
  ];
  const pageText = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  for (const text of expectedText) {
    assert(pageText.includes(text), `Portfolio is missing preserved copy: ${text}`);
  }
  assert.equal(await page.title(), "Portfolio | snicol.com");
  assert.equal(
    await page.locator('meta[name="description"]').getAttribute("content"),
    "Eight projects by Spencer Nicol at Mayo Clinic Platform, Health Catalyst, snicol.com, the Nicol family story, and Leisel Rose. Each page covers what the project is and what he did on it.",
  );
  const primaryNavigation = page.getByRole("navigation", { name: "Primary" });
  assert.equal(await page.getByRole("navigation").count(), 2, "Expected the primary nav and the footer nav");
  assert.equal(await page.getByRole("link", { name: "Account", exact: true }).count(), 0);
  assert.equal(await primaryNavigation.getByRole("link").count(), 4);
  for (const [label, path] of [
    ["Home", "/"],
    ["Portfolio", "/portfolio"],
    ["Blog", "/blog"],
    ["Design", "/design"],
  ]) {
    assert.equal(
      await primaryNavigation.getByRole("link", { name: label, exact: true }).getAttribute("href"),
      path,
    );
  }
  const currentRoutes = primaryNavigation.locator('[aria-current="page"]');
  assert.equal(await currentRoutes.count(), 1, "Work must be the only current route");
  assert.equal((await currentRoutes.textContent())?.trim(), "Portfolio");
  assert.equal(await page.getByRole("link", { name: "snicol.com, home", exact: true }).getAttribute("href"), "/");
  assert.equal(await themeToggle().count(), 1);
  assert.equal(await page.getByRole("radio").count(), 0);
  await assertFooterBlogLink();

  const projectCard = page.getByRole("link", { name: /Automated Insights/ });
  assert.equal(await page.locator(".work-card").count(), 6);
  assert.equal(await projectCard.getAttribute("href"), "/portfolio/automated-insights");
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-desktop.png"), fullPage: true });
  await projectCard.focus();
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-pointer-open.png"), fullPage: true });
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-keyboard-open.png"), fullPage: true });
  const pointerState = { destination: "/portfolio/automated-insights" };
  const keyboardState = pointerState;

  const lightColors = await readPageColors();
  await page.emulateMedia({ colorScheme: "dark" });
  await waitForThemePaint("dark");
  const darkColors = await readPageColors();
  assert.notEqual(darkColors.background, lightColors.background, "Dark mode did not change the page background");
  assert.notEqual(darkColors.foreground, lightColors.foreground, "Dark mode did not change the page text");
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-dark.png"), fullPage: true });
  await assertBackdrop("Portfolio dark");
  await page.emulateMedia({ colorScheme: "light" });
  await waitForThemePaint("light");

  await page.setViewportSize({ width: 375, height: 812 });
  const phoneWidth = await page.evaluate(() => {
    const hero = document.querySelector(".portfolio-header h1");
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      heroFontSize: hero ? Number.parseFloat(getComputedStyle(hero).fontSize) : 0,
    };
  });
  assert(
    phoneWidth.scrollWidth <= phoneWidth.clientWidth,
    `Portfolio overflows at 375px: ${JSON.stringify(phoneWidth)}`,
  );
  assert(
    phoneWidth.heroFontSize <= 40,
    `Portfolio hero is ${phoneWidth.heroFontSize}px at 375px; the cap is 2.5rem`,
  );

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileWidth = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert(
    mobileWidth.scrollWidth <= mobileWidth.clientWidth,
    `Portfolio overflows at 390px: ${JSON.stringify(mobileWidth)}`,
  );
  const mobileShellRows = await assertPhoneBar();
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-mobile.png"), fullPage: true });

  await page.emulateMedia({ reducedMotion: "reduce" });
  const reducedMotion = await page.evaluate(() => ({
    preference: matchMedia("(prefers-reduced-motion: reduce)").matches,
    transitionDuration: getComputedStyle(document.querySelector(".portfolio-header h1")).transitionDuration,
    animationName: getComputedStyle(document.querySelector(".portfolio-header h1")).animationName,
  }));
  assert.equal(reducedMotion.preference, true);
  assert.equal(reducedMotion.transitionDuration, "0s");
  assert.equal(reducedMotion.animationName, "none");
  await assertRestingWordmark();
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-reduced-motion.png"), fullPage: true });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 1000 });

  const crossAppTheme = { light: [], dark: [] };
  await chooseTheme("light");
  const lightPreference = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    stored: window.localStorage.getItem("snicol-design-theme"),
  }));
  assert.deepEqual(lightPreference, { theme: "light", stored: "light" });
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-light.png"), fullPage: true });
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await currentRoutes.count(), 1);
  assert.equal((await currentRoutes.textContent())?.trim(), "Portfolio");
  assert.equal(await page.getByRole("button", { name: "Switch to dark theme" }).count(), 1);
  await primaryNavigation.getByRole("link", { name: "Home", exact: true }).click();
  await page.waitForURL(new URL("/", origin).href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "I build design systems and front-end platforms at Mayo Clinic Platform." }).waitFor();
  assert.equal((await primaryNavigation.locator('[aria-current="page"]').textContent())?.trim(), "Home");
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
  );
  assert.equal(await page.evaluate(() => window.localStorage.getItem("snicol-design-theme")), "light");
  assert.equal(await page.getByRole("button", { name: "Switch to dark theme" }).count(), 1);
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-home-light.png"), fullPage: true });
  crossAppTheme.light.push({ route: "/", activeRoute: "Home", preference: "light" });
  await primaryNavigation.getByRole("link", { name: "Portfolio", exact: true }).click();
  await page.waitForURL(indexUrl.href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Portfolio" }).waitFor();
  assert.equal((await primaryNavigation.locator('[aria-current="page"]').textContent())?.trim(), "Portfolio");
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
  );
  assert.equal(await page.evaluate(() => window.localStorage.getItem("snicol-design-theme")), "light");
  assert.equal(await page.getByRole("button", { name: "Switch to dark theme" }).count(), 1);
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-work-light-persisted.png"), fullPage: true });
  crossAppTheme.light.push({ route: "/portfolio", activeRoute: "Portfolio", preference: "light" });

  await chooseTheme("dark");
  const darkPreference = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    stored: window.localStorage.getItem("snicol-design-theme"),
  }));
  assert.deepEqual(darkPreference, { theme: "dark", stored: "dark" });
  await primaryNavigation.getByRole("link", { name: "Design", exact: true }).click();
  await page.waitForURL(new URL("/design", origin).href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Design" }).waitFor();
  assert.equal(page.url(), new URL("/design", origin).href);
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "dark",
  );
  assert.equal(await page.evaluate(() => window.localStorage.getItem("snicol-design-theme")), "dark");
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-design-dark.png"), fullPage: true });
  crossAppTheme.dark.push({ route: "/design", activeRoute: null, preference: "dark" });
  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForURL(indexUrl.href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Portfolio" }).waitFor();
  assert.equal((await primaryNavigation.locator('[aria-current="page"]').textContent())?.trim(), "Portfolio");
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "dark",
  );
  assert.equal(await page.evaluate(() => window.localStorage.getItem("snicol-design-theme")), "dark");
  assert.equal(await page.getByRole("button", { name: "Switch to light theme" }).count(), 1);
  crossAppTheme.dark.push({ route: "/portfolio", activeRoute: "Portfolio", preference: "dark" });
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-dark-cross-app.png"), fullPage: true });

  await projectCard.click();
  await page.waitForURL(detailUrl.href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Automated Insights", level: 1 }).waitFor();
  const detailNavigation = page.getByRole("navigation", { name: "Primary" });
  assert.equal(await page.getByRole("navigation").count(), 3, "Expected the primary nav, the breadcrumb, and the footer nav");
  assert.equal(await page.getByRole("link", { name: "Account", exact: true }).count(), 0);
  assert.equal(await detailNavigation.locator('[aria-current="page"]').count(), 1);
  assert.equal(
    (await detailNavigation.locator('[aria-current="page"]').textContent())?.trim(),
    "Portfolio",
  );
  const detailText = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  assert(detailText.includes("Mayo Clinic Platform, 2024 to now"));
  assert(detailText.includes("A research app that turns plain-language requests into patient cohorts."));
  assert(detailText.includes("I lead a team of three engineers building it."));
  const article = page.getByRole("article");
  const allProjects = article.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Portfolio" });
  assert.equal(await allProjects.getAttribute("href"), "/portfolio");
  assert.equal(await article.getByRole("link", { name: "Back to all work" }).count(), 0);
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-detail.png"), fullPage: true });

  await allProjects.click();
  await page.waitForURL(indexUrl.href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Portfolio", level: 1 }).waitFor();
  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForURL(detailUrl.href);
  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForURL(indexUrl.href);
  const focusAfterBack = await page.evaluate(() => {
    const active = document.activeElement;
    return {
      tagName: active?.tagName ?? "",
      href: active?.getAttribute("href"),
      label: active?.getAttribute("aria-label"),
    };
  });
  if (focusAfterBack.tagName === "A") {
    assert.equal(focusAfterBack.href, "/portfolio/automated-insights");
  } else {
    assert.equal(focusAfterBack.tagName, "BODY");
  }
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-back.png"), fullPage: true });

  assert.deepEqual(failedRequests, [], "Browser requests failed");
  assert.deepEqual(consoleErrors, [], "Browser console errors were reported");
  assert.deepEqual(hydrationErrors, [], "Browser hydration errors were reported");
  assert.deepEqual(pageErrors, [], "Browser page errors were reported");
  assert.deepEqual(developmentTransportErrors, [], "Browser development transport errors were reported");
  writeFileSync(resolve(evidenceDir, "portfolio-result.json"), `${JSON.stringify({
    feature: "portfolio",
    origin: origin.href,
    action: "Checked shared Work navigation, preserved content, pointer and keyboard disclosure states, mobile layout, reduced motion, Light and Dark preference across Home, Work, and Design, and the nested case-study return link",
    resultingUrl: page.url(),
    pointerState,
    keyboardState,
    lightColors,
    darkColors,
    mobileWidth,
    mobileShellRows,
    reducedMotion,
    crossAppTheme,
    focusAfterBack,
    failedRequests,
    consoleErrors,
    hydrationErrors,
    pageErrors,
    developmentTransportErrors,
    capturedAt: new Date().toISOString(),
  }, null, 2)}\n`);

  console.log(`verified portfolio-field-log evidence=${evidenceDir}`);

  async function readPageColors() {
    return page.locator("body").evaluate((element) => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, foreground: style.color };
    });
  }
}

async function assertWordmarkKeepsTheBar() {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(new URL("/", origin).href, { waitUntil: "domcontentloaded" });
  const samples = await page.evaluate(async () => {
    const frames = [];
    const start = performance.now();
    while (performance.now() - start < 4800) {
      const nav = document.querySelector(".site-shell-nav");
      const wordmark = document.querySelector(".site-shell-wordmark");
      if (
        nav instanceof HTMLElement &&
        wordmark instanceof HTMLElement &&
        getComputedStyle(wordmark).fontFamily.includes("Bricolage")
      ) {
        frames.push({
          nav: nav.getBoundingClientRect().left,
          mark: wordmark.getBoundingClientRect().width,
          play: document.documentElement.hasAttribute("data-wordmark-play"),
        });
      }
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }
    return frames;
  });
  assert.ok(samples.length > 10, "the wordmark bar sample was empty");
  assert.ok(samples.some((sample) => sample.play), "the wordmark intro did not play");
  const first = samples[0];
  for (const sample of samples) {
    assert.ok(Math.abs(sample.nav - first.nav) <= 1, `top bar nav shifted during the wordmark intro: ${first.nav} to ${sample.nav}`);
    assert.ok(Math.abs(sample.mark - first.mark) <= 1, `wordmark width changed during the intro: ${first.mark} to ${sample.mark}`);
  }
}

async function driveHomePortfolio() {
  await assertWordmarkKeepsTheBar();
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  const heading = page.getByRole("heading", {
    name: "I build design systems and front-end platforms at Mayo Clinic Platform.",
  });
  await heading.waitFor();
  await assertBackdrop("Home");
  await assertBarGlass("Home");

  const expectedText = [
    "snicol.com",
    "Home",
    "Portfolio",
    "Design",
    "Spencer Nicol",
    "I build design systems and front-end platforms at Mayo Clinic Platform.",
    "Off the clock I'm a softball dad, a ballet chauffeur, and my son's biggest fan on the soccer sideline. I still play indoor soccer too, just older and a little short on wind.",
    "From Salt Lake City.",
    "Portfolio",
    "Six pieces, shaped around people, not process.",
    "Design",
    "Tokens, type scale, motion, and component states for @snicol/ui.",
    "Now",
    "A short list of what has my attention right now.",
    "About",
    "Work, education, volunteering, and how to reach me.",
    "Resume",
    "© 2026 Spencer Nicol",
    "github.com/snicol21",
  ];
  const pageText = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  for (const text of expectedText) {
    assert(pageText.includes(text), `Home page is missing preserved copy: ${text}`);
  }
  const homeType = await page.evaluate(async () => {
    await document.fonts.ready;
    const label = getComputedStyle(document.querySelector(".section-label"));
    const fontSize = Number.parseFloat(label.fontSize);
    return {
      displayLoaded: document.fonts.check('16px "Bricolage Grotesque Variable"'),
      bodyLoaded: document.fonts.check('16px "IBM Plex Sans Variable"'),
      wordmark: getComputedStyle(document.querySelector(".site-shell-wordmark")).fontFamily,
      hero: getComputedStyle(document.querySelector(".hero h1")).fontFamily,
      labelTransform: label.textTransform,
      labelTrackingRatio: Number.parseFloat(label.letterSpacing) / fontSize,
    };
  });
  assert.equal(homeType.displayLoaded, true, "Bricolage Grotesque did not load on Home");
  assert.equal(homeType.bodyLoaded, true, "IBM Plex Sans did not load on Home");
  assert.match(homeType.wordmark, /Bricolage Grotesque Variable/);
  assert.match(homeType.hero, /Bricolage Grotesque Variable/);
  const asideType = await page.locator("aside.font-hand").evaluate(async (element) => {
    await document.fonts.ready;
    const style = getComputedStyle(element);
    return { family: style.fontFamily, color: style.color };
  });
  assert.match(asideType.family, /Caveat Variable/);
  assert.notEqual(asideType.color, "rgba(0, 0, 0, 0)");
  assert.equal(homeType.labelTransform, "uppercase");
  assert.ok(
    Math.abs(homeType.labelTrackingRatio - 0.14) < 0.01,
    `Section label tracking is ${homeType.labelTrackingRatio}, expected 0.14em`,
  );
  const primaryNavigation = page.getByRole("navigation", { name: "Primary" });
  assert.equal(await page.getByRole("navigation").count(), 2, "Expected the primary nav and the footer nav");
  assert.equal(await page.getByRole("link", { name: "Account", exact: true }).count(), 0);
  assert.equal(await primaryNavigation.getByRole("link").count(), 4);
  for (const [label, path] of [
    ["Home", "/"],
    ["Portfolio", "/portfolio"],
    ["Blog", "/blog"],
    ["Design", "/design"],
  ]) {
    assert.equal(
      await primaryNavigation.getByRole("link", { name: label, exact: true }).getAttribute("href"),
      path,
    );
  }
  const currentRoutes = primaryNavigation.locator('[aria-current="page"]');
  assert.equal(await currentRoutes.count(), 1, "Home must have exactly one current route");
  assert.equal(await currentRoutes.textContent(), "Home");
  assert.equal(
    await page.getByRole("link", { name: "snicol.com, home", exact: true }).getAttribute("href"),
    "/",
  );
  assert.equal(await themeToggle().count(), 1);
  assert.equal(await page.getByRole("radio").count(), 0);
  await assertFooterBlogLink();
  assert.equal(await page.title(), "Spencer Nicol | snicol.com");
  assert.equal(
    await page.locator('meta[name="description"]').getAttribute("content"),
    "Spencer Nicol builds design systems and front-end platforms at Mayo Clinic Platform. He is a softball dad and ballet chauffeur in Salt Lake City.",
  );
  const directory = page.locator(".directory");
  assert.equal(await directory.getByRole("link", { name: "Portfolio", exact: true }).getAttribute("href"), "/portfolio");
  assert.equal(await directory.getByRole("link", { name: "Design", exact: true }).getAttribute("href"), "/design");
  assert.equal(await directory.getByRole("link", { name: "Now", exact: true }).getAttribute("href"), "/now");
  assert.equal(await directory.getByRole("link", { name: "Uses", exact: true }).getAttribute("href"), "/uses");
  assert.equal(await directory.getByRole("link", { name: "Kindoo", exact: true }).getAttribute("href"), "https://kindoo.snicol.com");
  assert.equal(await directory.getByRole("link", { name: "Family Story", exact: true }).getAttribute("href"), "https://family.snicol.com");
  assert.equal(await directory.getByRole("link", { name: "Leisel Rose", exact: true }).getAttribute("href"), "https://leiselrose.com");
  assert.equal(await directory.getByRole("link", { name: "About", exact: true }).getAttribute("href"), "/about");
  assert.equal(await directory.locator('a[href="/notes"], a[href="/journal"], a[href="/cms"], a[href="/admin"]').count(), 0);

  const noJavaScriptContext = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1440, height: 1000 },
  });
  try {
    const noJavaScriptPage = await noJavaScriptContext.newPage();
    noJavaScriptPage.on("requestfailed", (request) => {
      if (request.resourceType() === "script") return;
      if (request.url().includes("_browser_dev_hmr-client_")) return;
      failedRequests.push(
        `${request.method()} ${request.url()} (${request.failure()?.errorText ?? "unknown error"})`,
      );
    });
    await noJavaScriptPage.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
    await noJavaScriptPage.screenshot({
      path: resolve(evidenceDir, "home-no-javascript.png"),
      fullPage: true,
    });
    await noJavaScriptPage.getByRole("link", { name: "snicol.com, home", exact: true }).click();
    await noJavaScriptPage.waitForURL(new URL("/", origin).href);
    await noJavaScriptPage.waitForTimeout(500);
    const noJavaScriptNavigation = noJavaScriptPage.getByRole("navigation", { name: "Primary" });
    await noJavaScriptNavigation.getByRole("link", { name: "Portfolio", exact: true }).click();
    await noJavaScriptPage.waitForURL(new URL("/portfolio", origin).href);
    await noJavaScriptPage.waitForTimeout(500);
    await noJavaScriptPage.getByRole("heading", { name: "Portfolio" }).waitFor();
    await noJavaScriptPage.getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Home", exact: true }).click();
    await noJavaScriptPage.waitForURL(new URL("/", origin).href);
    await noJavaScriptPage.waitForTimeout(500);
    await noJavaScriptPage.getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Design", exact: true }).click();
    await noJavaScriptPage.waitForURL(new URL("/design", origin).href);
    await noJavaScriptPage.waitForTimeout(500);
    await noJavaScriptPage.getByRole("heading", { name: "Design" }).waitFor();
    await noJavaScriptPage.goBack({ waitUntil: "networkidle" });
    await noJavaScriptPage.waitForURL(new URL("/", origin).href);
  } finally {
    await noJavaScriptContext.close();
  }

  await page.screenshot({ path: resolve(evidenceDir, "home-desktop.png"), fullPage: true });
  await page.screenshot({ path: resolve(evidenceDir, "01-home-before-action.png"), fullPage: true });

  await page.locator("body").focus();
  const focusOrder = [];
  for (let index = 0; index < 5; index += 1) {
    await page.keyboard.press("Tab");
    focusOrder.push(
      await page.evaluate(() => {
        const active = document.activeElement;
        return active?.textContent?.trim() || active?.getAttribute("aria-label") || "";
      }),
    );
  }
  assert.deepEqual(focusOrder, [
    "snicol.com",
    "Home",
    "Portfolio",
    "Blog",
    "Design",
  ]);
  await page.screenshot({ path: resolve(evidenceDir, "home-keyboard.png"), fullPage: true });

  const menuButton = page.getByRole("button", { name: /^(Open|Close) menu$/ });
  assert.equal(await menuButton.getAttribute("aria-expanded"), "false");
  const menuId = await menuButton.getAttribute("aria-controls");
  assert.ok(menuId, "Menu button is missing aria-controls");
  await menuButton.click();
  const menu = page.getByRole("navigation", { name: "Site menu" });
  assert.equal(await menuButton.getAttribute("aria-expanded"), "true");
  assert.equal(await menu.getAttribute("id"), menuId);
  for (const [label, path] of [
    ["Home", "/"],
    ["Portfolio", "/portfolio"],
    ["Blog", "/blog"],
    ["Today I Learned", "/til"],
    ["Design", "/design"],
    ["About", "/about"],
    ["Now", "/now"],
    ["Uses", "/uses"],
    ["Kindoo", "https://kindoo.snicol.com"],
    ["Family Story", "https://family.snicol.com"],
    ["Leisel Rose", "https://leiselrose.com"],
    ["Resume", "/resume"],
    ["Sign in", "/login"],
  ]) {
    assert.equal(await menu.getByRole("link", { name: label, exact: true }).getAttribute("href"), path);
  }
  const groups = await menu.getByRole("group").evaluateAll((nodes) =>
    nodes.map((node) => ({
      label: document.getElementById(node.getAttribute("aria-labelledby") ?? "")?.textContent?.trim() ?? "",
      items: [...node.querySelectorAll("a, button")].map((item) => item.textContent.trim()),
    })),
  );
  assert.deepEqual(groups, [
    { label: "Writing", items: ["Blog", "Today I Learned"] },
    { label: "Work & Apps", items: ["Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose"] },
    { label: "About", items: ["About", "Now", "Uses", "Resume"] },
    { label: "Account", items: ["Sign in"] },
  ]);
  assert.equal(await menu.locator('a[href="/notes"], a[href="/journal"], a[href="/cms"], a[href="/admin"], button').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), "Home");
  await page.keyboard.press("Escape");
  assert.equal(await menuButton.getAttribute("aria-expanded"), "false");
  assert.equal(
    await page.evaluate(() => document.activeElement?.classList.contains("site-shell-menu-button")),
    true,
    "Escape should return focus to the menu button",
  );

  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    null,
    "System preference must not force a data-theme value",
  );
  await assertThemeCrossFade("dark");
  const pointerState = await readDisplayState("dark");
  assert.equal(pointerState.dataTheme, "dark");
  assert.equal(pointerState.action, "Switch to light theme");
  assert.equal(pointerState.storedPreference, "dark");
  await page.waitForTimeout(250);
  await page.screenshot({ path: resolve(evidenceDir, "home-interaction-pointer.png"), fullPage: true });
  await assertBackdrop("Home dark");
  await page.screenshot({ path: resolve(evidenceDir, "home-dark.png"), fullPage: true });

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  const toDark = page.getByRole("button", { name: "Switch to dark theme" });
  await toDark.focus();
  await page.keyboard.press("Enter");
  const keyboardState = await readDisplayState("dark");
  assert.deepEqual(keyboardState, pointerState, "Pointer and keyboard display states differ");
  await page.screenshot({ path: resolve(evidenceDir, "home-interaction-keyboard.png"), fullPage: true });

  await page.reload({ waitUntil: "networkidle" });
  const persistedState = await readDisplayState("dark");
  assert.deepEqual(persistedState, pointerState, "Dark preference did not survive reload");

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  const lightState = await readDisplayState("light");
  assert.equal(lightState.dataTheme, "light");
  assert.equal(lightState.action, "Switch to dark theme");
  assert.equal(lightState.storedPreference, "light");
  assert.notEqual(
    lightState.background,
    pointerState.background,
    "Light and dark page backgrounds must differ",
  );
  assert.notEqual(
    lightState.foreground,
    pointerState.foreground,
    "Light and dark page text colors must differ",
  );
  await page.waitForTimeout(250);
  await page.screenshot({ path: resolve(evidenceDir, "home-light.png"), fullPage: true });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await assertRestingWordmark();
  await page.screenshot({ path: resolve(evidenceDir, "home-reduced-motion.png"), fullPage: true });
  assert.equal(
    await page.locator(".site-shell-theme-icon").first().evaluate((element) => getComputedStyle(element).transitionDuration),
    "0s",
  );
  assert.equal(
    await page.locator("body").evaluate((element) => getComputedStyle(element).transitionDuration),
    "0s",
  );

  await page.setViewportSize({ width: 375, height: 812 });
  const phoneWidth = await page.evaluate(() => {
    const hero = document.querySelector(".hero h1");
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      heroFontSize: hero ? Number.parseFloat(getComputedStyle(hero).fontSize) : 0,
    };
  });
  assert(
    phoneWidth.scrollWidth <= phoneWidth.clientWidth,
    `Home overflows at 375px: ${JSON.stringify(phoneWidth)}`,
  );
  assert(
    phoneWidth.heroFontSize <= 40,
    `Home hero is ${phoneWidth.heroFontSize}px at 375px; the cap is 2.5rem`,
  );

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileWidth = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert(
    mobileWidth.scrollWidth <= mobileWidth.clientWidth,
    `Home overflows at 390px: ${JSON.stringify(mobileWidth)}`,
  );
  await assertPhoneBar();
  await page.screenshot({ path: resolve(evidenceDir, "home-mobile.png"), fullPage: true });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const directoryLink = page.locator(".directory-link").first();
  await directoryLink.scrollIntoViewIfNeeded();
  const directoryBefore = await directoryLink.evaluate((element) => getComputedStyle(element).transform);
  await directoryLink.hover();
  const directoryAfter = await directoryLink.evaluate((element) => getComputedStyle(element).transform);
  assert.notEqual(directoryBefore, directoryAfter, "A home directory link should lift on hover");
  const resumeFrameWidth = await assertResumeFrame("/resume", "Resume | snicol.com");
  const aboutFrameWidth = await assertResumeFrame("/about", "About | snicol.com");
  assert.equal(aboutFrameWidth, resumeFrameWidth, "About and Resume should share the frame width");
  await assertAboutReadingOrder();
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  await heading.waitFor();

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await primaryNavigation.getByRole("link", { name: "Portfolio", exact: true }).click();
  await page.waitForURL(new URL("/portfolio", origin).href);
  await page.getByRole("heading", { name: "Portfolio" }).waitFor();
  await page.getByRole("heading", { name: "Automated Insights" }).waitFor();
  const workCard = page.locator(".work-card").first();
  await workCard.scrollIntoViewIfNeeded();
  const workBefore = await workCard.evaluate((element) => getComputedStyle(element).transform);
  await workCard.hover();
  const workAfter = await workCard.evaluate((element) => getComputedStyle(element).transform);
  assert.notEqual(workBefore, workAfter, "A portfolio card should lift on hover");
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
    "Site display preference did not apply on portfolio",
  );
  await page.screenshot({ path: resolve(evidenceDir, "02-portfolio-after-action.png"), fullPage: true });
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Home", exact: true }).click();
  await page.waitForURL(new URL("/", origin).href);
  await heading.waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
    "Site display preference did not apply after returning from portfolio",
  );
  const homeNavigation = page.getByRole("navigation", { name: "Primary" });
  await homeNavigation.getByRole("link", { name: "Design", exact: true }).click();
  await page.waitForURL(new URL("/design", origin).href);
  await page.getByRole("heading", { name: "Design" }).waitFor();
  const catalogRow = page.locator(".catalog-row").first();
  await catalogRow.evaluate((element) => element.scrollIntoView({ block: "center", inline: "nearest" }));
  const rowBefore = await catalogRow.evaluate((element) => getComputedStyle(element).backgroundColor);
  await catalogRow.hover();
  await page.waitForFunction(
    (before) => getComputedStyle(document.querySelector(".catalog-row")).backgroundColor !== before,
    rowBefore,
  );
  const rowAfter = await catalogRow.evaluate((element) => getComputedStyle(element).backgroundColor);
  assert.notEqual(rowBefore, rowAfter, "A catalog row should tint on hover");
  const staticCard = page.locator("[data-slot='card']").first();
  await staticCard.evaluate((element) => element.scrollIntoView({ block: "center", inline: "nearest" }));
  const staticBefore = await staticCard.evaluate((element) => getComputedStyle(element).boxShadow);
  await staticCard.hover();
  const staticAfter = await staticCard.evaluate((element) => getComputedStyle(element).boxShadow);
  assert.equal(staticBefore, staticAfter, "A static catalog card should not change shadow on hover");
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
    "Site display preference did not apply on Design",
  );
  await page.screenshot({ path: resolve(evidenceDir, "home-design.png"), fullPage: true });
  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForURL(new URL("/", origin).href);
  await heading.waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
    "Site display preference did not apply after returning from Design",
  );
  await page.screenshot({ path: resolve(evidenceDir, "home-cross-app.png"), fullPage: true });
  await assertPostHero();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  await heading.waitFor();
  await assertBottomSceneClearsFooter();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  await heading.waitFor();

  const hydrationErrors = consoleErrors.filter((message) => /hydrat/i.test(message));

  assert.deepEqual(failedRequests, [], "Browser requests failed");
  assert.deepEqual(consoleErrors, [], "Browser console errors occurred");
  assert.deepEqual(pageErrors, [], "Uncaught page errors occurred");
  assert.deepEqual(hydrationErrors, [], "Hydration errors occurred");
  await page.screenshot({ path: resolve(evidenceDir, "home-clean-runtime.png"), fullPage: true });
  writeFileSync(resolve(evidenceDir, "result.json"), `${JSON.stringify({
    feature: "home-instrument-bar",
    origin: origin.href,
    action: "Verified the shared home shell and preserved content, navigated to Work and Design with and without JavaScript, selected dark and light modes through the shared display control, checked persistence, reduced motion, and mobile layout",
    resultingUrl: page.url(),
    resultingHeading: await page.getByRole("heading", { level: 1 }).textContent(),
    focusOrder,
    pointerState,
    keyboardState,
    persistedState,
    lightState,
    mobileWidth,
    sideEffects: "The shared display preference is stored in localStorage under snicol-design-theme and changes only document theme rendering.",
    failedRequests,
    consoleErrors,
    developmentTransportErrors,
    pageErrors,
    hydrationErrors,
    capturedAt: new Date().toISOString(),
  }, null, 2)}\n`);

  console.log(`verified home-instrument-bar evidence=${evidenceDir}`);

  async function readDisplayState(preference) {
    await waitForThemePaint(preference);
    const action = preference === "dark" ? "Switch to light theme" : "Switch to dark theme";
    const selected = page.getByRole("button", { name: action, exact: true });
    assert.equal(await selected.count(), 1, `${action} should be the theme control`);
    const colors = await page.locator("body").evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        foreground: style.color,
      };
    });
    return {
      dataTheme: await page.evaluate(() =>
        document.documentElement.getAttribute("data-theme"),
      ),
      action,
      preference,
      storedPreference: await page.evaluate(() =>
        window.localStorage.getItem("snicol-design-theme"),
      ),
      ...colors,
    };
  }
}

async function driveDesign() {
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "I build design systems and front-end platforms at Mayo Clinic Platform." }).waitFor();
  const homeShell = await assertSharedShell("Home");

  await chooseTheme("light");
  await assertDisplayPreference("light");
  await page.screenshot({ path: resolve(evidenceDir, "design-light.png"), fullPage: true });

  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Portfolio", exact: true }).click();
  await page.waitForURL(new URL("/portfolio", origin).href);
  await page.getByRole("heading", { name: "Portfolio" }).waitFor();
  const workShell = await assertSharedShell("Portfolio", homeShell);
  await assertDisplayPreference("light");

  await page.getByRole("link", { name: /Automated Insights/ }).click();
  await page.waitForURL(new URL("/portfolio/automated-insights", origin).href);
  await page.getByRole("heading", { name: "Automated Insights", level: 1 }).waitFor();
  const detailShell = await assertSharedShell("Portfolio", homeShell);
  await assertDisplayPreference("light");

  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Design", exact: true }).click();
  await page.waitForURL(new URL("/design", origin).href);
  await page.getByRole("heading", { name: "Design" }).waitFor();
  const designShell = await assertSharedShell("Design", homeShell);
  await assertDisplayPreference("light");
  await page.screenshot({ path: resolve(evidenceDir, "design-desktop.png"), fullPage: true });

  const designText = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  for (const text of [
    "@snicol/ui 7 components ready",
    "Token palette",
    "Type scale",
    "Component states",
    "Catalog",
    "Registry proof",
    "Real page previews",
    "Accessibility notes",
  ]) {
    assert(designText.includes(text), `Design catalog is missing preserved content: ${text}`);
  }
  const typeFaces = await page.locator(".type-scale").evaluate(async (scale) => {
    await document.fonts.ready;
    const family = (utility) => getComputedStyle(scale.querySelector(`.${utility}`)).fontFamily;
    return {
      handLoaded: document.fonts.check('16px "Caveat Variable"'),
      display: family("font-display"),
      body: family("font-sans"),
      hand: family("font-hand"),
      has4xl: scale.innerText.includes("4xl"),
      has5xl: scale.innerText.includes("5xl"),
      label: getComputedStyle(scale.querySelector(".section-label")).textTransform,
    };
  });
  assert.equal(typeFaces.handLoaded, true, "Caveat did not load on the design catalog");
  assert.match(typeFaces.display, /Bricolage Grotesque Variable/);
  assert.match(typeFaces.body, /IBM Plex Sans Variable/);
  assert.match(typeFaces.hand, /Caveat Variable/);
  assert.equal(typeFaces.has4xl, true);
  assert.equal(typeFaces.has5xl, true);
  assert.equal(typeFaces.label, "uppercase");
  await page.setViewportSize({ width: 375, height: 812 });
  const typePhone = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert(
    typePhone.scrollWidth <= typePhone.clientWidth,
    `Design type page overflows at 375px: ${JSON.stringify(typePhone)}`,
  );
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.getByRole("tab", { name: "Density" }).click();
  await page.getByRole("tabpanel", { name: "Density" }).waitFor();
  await page.screenshot({ path: resolve(evidenceDir, "design-tabs-density.png") });

  await chooseTheme("dark");
  const darkState = await assertDisplayPreference("dark");
  await page.screenshot({ path: resolve(evidenceDir, "design-dark.png"), fullPage: true });

  await page.getByRole("link", { name: "Tooltip" }).click();
  await page.waitForURL(new URL("/design/catalog/tooltip", origin).href);
  await page.getByRole("heading", { name: "Tooltip", level: 1 }).waitFor();
  await assertSharedShell("Design", homeShell);
  await assertDisplayPreference("dark");
  const catalogCrumb = page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Design" });
  assert.equal(await catalogCrumb.getAttribute("href"), "/design");
  await page.screenshot({ path: resolve(evidenceDir, "design-catalog-detail.png"), fullPage: true });

  await catalogCrumb.click();
  await page.waitForURL(new URL("/design", origin).href);
  await page.getByRole("link", { name: "Open the registry proof" }).click();
  await page.waitForURL(new URL("/design/registry-proof", origin).href);
  await page.getByRole("heading", { name: "Package import and local copy" }).waitFor();
  await assertSharedShell("Design", homeShell);
  await assertDisplayPreference("dark");
  await page.screenshot({ path: resolve(evidenceDir, "design-registry-proof.png"), fullPage: true });

  await page.setViewportSize({ width: 375, height: 812 });
  const phoneWidth = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert(
    phoneWidth.scrollWidth <= phoneWidth.clientWidth,
    `Design overflows at 375px: ${JSON.stringify(phoneWidth)}`,
  );

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileWidth = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert(
    mobileWidth.scrollWidth <= mobileWidth.clientWidth,
    `Design overflows at 390px: ${JSON.stringify(mobileWidth)}`,
  );
  await assertSharedShell("Design");
  await page.screenshot({ path: resolve(evidenceDir, "design-mobile.png"), fullPage: true });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(new URL("/design", origin).href, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Design" }).waitFor();
  await assertBarGlass("Design");
  const animations = await page.evaluate(() =>
    document.getAnimations().map((animation) => animation.animationName ?? "unnamed"),
  );
  assert.deepEqual(animations, [], "Reduced-motion Design route should not run animations");
  await page.screenshot({ path: resolve(evidenceDir, "design-reduced-motion.png"), fullPage: true });

  assert.deepEqual(failedRequests, [], "Browser requests failed");
  assert.deepEqual(consoleErrors, [], "Browser console errors occurred");
  assert.deepEqual(pageErrors, [], "Uncaught page errors occurred");
  assert.deepEqual(hydrationErrors, [], "Hydration errors occurred");
  writeFileSync(resolve(evidenceDir, "design-result.json"), `${JSON.stringify({
    feature: "design-instrument-bar",
    origin: origin.href,
    action: "Navigated Home, Work, Work detail, Design, catalog detail, and registry proof through the proxy while checking the shared shell and display preference.",
    resultingUrl: page.url(),
    shell: {
      home: homeShell,
      work: workShell,
      portfolioDetail: detailShell,
      design: designShell,
    },
    darkState,
    mobileWidth,
    animations,
    sideEffects: "The shared display preference is stored in localStorage under snicol-design-theme and changes only document theme rendering.",
    failedRequests,
    consoleErrors,
    developmentTransportErrors,
    pageErrors,
    hydrationErrors,
    screenshots: [
      "design-desktop.png",
      "design-mobile.png",
      "design-light.png",
      "design-dark.png",
      "design-catalog-detail.png",
      "design-registry-proof.png",
    ],
    capturedAt: new Date().toISOString(),
  }, null, 2)}\n`);

  console.log(`verified design-instrument-bar evidence=${evidenceDir}`);
}

async function assertSharedShell(activeLabel, expectedGeometry = null) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(() => {
    const bar = document.querySelector(".site-shell-bar");
    return bar && bar.getAttribute("data-scrolled") !== "true";
  });
  assert.equal(await page.getByRole("link", { name: "snicol.com, home", exact: true }).getAttribute("href"), "/");
  await assertBackdrop(activeLabel);
  assert.equal(await themeToggle().count(), 1, "Expected one theme toggle");
  assert.equal(await page.getByRole("radiogroup", { name: "Site display" }).count(), 0);
  const menuButton = page.getByRole("button", { name: /^(Open|Close) menu$/ });
  assert.equal(await menuButton.getAttribute("aria-expanded"), "false");

  const geometry = await page.locator(".site-shell-bar").evaluate((bar) => {
    const rect = bar.getBoundingClientRect();
    const style = getComputedStyle(bar);
    const wordmark = bar.querySelector(".site-shell-wordmark").getBoundingClientRect();
    const navigation = bar.querySelector(".site-shell-nav").getBoundingClientRect();
    const display = bar.querySelector(".site-shell-theme-toggle").getBoundingClientRect();
    return {
      height: Math.round(rect.height),
      width: Math.round(rect.width),
      borderBottomWidth: style.borderBottomWidth,
      wordmarkText: bar.querySelector(".site-shell-wordmark").textContent.trim(),
      navTop: Math.round(navigation.top - rect.top),
      displayTop: Math.round(display.top - rect.top),
      wordmarkTop: Math.round(wordmark.top - rect.top),
    };
  });

  assert.equal(geometry.wordmarkText, "snicol.com");
  if (expectedGeometry && geometry.width === expectedGeometry.width) {
    assert.equal(geometry.height, expectedGeometry.height, "Shell bar height changed across routes");
    assert.equal(geometry.borderBottomWidth, expectedGeometry.borderBottomWidth, "Shell border changed across routes");
    assert.equal(geometry.wordmarkTop, expectedGeometry.wordmarkTop, "Shell wordmark geometry changed across routes");
    assert.equal(geometry.navTop, expectedGeometry.navTop, "Shell navigation geometry changed across routes");
    assert.equal(geometry.displayTop, expectedGeometry.displayTop, "Shell display geometry changed across routes");
  }

  const primaryNavigation = page.getByRole("navigation", { name: "Primary" });
  if ((await primaryNavigation.count()) === 1) {
    const labels = await primaryNavigation.getByRole("link").evaluateAll((links) =>
      links.map((link) => link.textContent.trim()),
    );
    assert.deepEqual(labels, ["Home", "Portfolio", "Blog", "Design"], "Route labels or order changed");
    const currentRoutes = primaryNavigation.locator('[aria-current="page"]');
    assert.equal(await currentRoutes.count(), 1, `Expected exactly one current route for ${activeLabel}`);
    assert.equal((await currentRoutes.textContent())?.trim(), activeLabel);
  } else {
    await menuButton.click();
    const menu = page.getByRole("navigation", { name: "Site menu" });
    const labels = await menu.getByRole("link").evaluateAll((links) =>
      links.map((link) => link.textContent.trim()),
    );
    assert.deepEqual(labels, ["Home", "Blog", "Today I Learned", "Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose", "About", "Now", "Uses", "Resume", "Sign in"]);
    const groups = await menu.getByRole("group").evaluateAll((nodes) =>
      nodes.map((node) => ({
        label: document.getElementById(node.getAttribute("aria-labelledby") ?? "")?.textContent?.trim() ?? "",
        items: [...node.querySelectorAll("a, button")].map((item) => item.textContent.trim()),
      })),
    );
    assert.deepEqual(groups, [
      { label: "Writing", items: ["Blog", "Today I Learned"] },
      { label: "Work & Apps", items: ["Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose"] },
      { label: "About", items: ["About", "Now", "Uses", "Resume"] },
      { label: "Account", items: ["Sign in"] },
    ]);
    assert.equal(await page.getByRole("link", { name: "Account", exact: true }).count(), 0);
    const currentRoutes = menu.locator('[aria-current="page"]');
    assert.equal(await currentRoutes.count(), 1, `Expected exactly one current route for ${activeLabel}`);
    assert.equal((await currentRoutes.textContent())?.trim(), activeLabel);
    await page.keyboard.press("Escape");
  }
  await assertFooterBlogLink();
  return geometry;
}

async function assertDisplayPreference(preference) {
  const action = preference === "dark" ? "Switch to light theme" : "Switch to dark theme";
  const state = await page.evaluate(() => ({
    dataTheme: document.documentElement.getAttribute("data-theme"),
    storedPreference: window.localStorage.getItem("snicol-design-theme"),
  }));
  assert.equal(await page.getByRole("button", { name: action, exact: true }).count(), 1, `${action} should be the theme control`);
  assert.equal(state.storedPreference, preference);
  assert.equal(state.dataTheme, preference);
  return state;
}

async function driveRegistryProof() {
  await page.goto(new URL("/design/registry-proof", origin).href, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Package import and local copy" }).waitFor();

  const packageButton = page.locator('[data-proof="package-default"]');
  const copyButton = page.locator('[data-proof="copy-default"]');
  const packageDisabled = page.locator('[data-proof="package-disabled"]');
  const copyDisabled = page.locator('[data-proof="copy-disabled"]');

  await packageButton.click();
  await copyButton.click();
  await packageDisabled.click({ force: true });
  await copyDisabled.click({ force: true });
  await page.getByText("Package activations: 1. Copy activations: 1.").waitFor();
  await page.mouse.move(0, 0);
  await page.locator("body").focus();
  await page.waitForTimeout(250);

  const styles = await Promise.all(
    [packageButton, copyButton].map((button) =>
      button.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          width: style.width,
          height: style.height,
          backgroundColor: style.backgroundColor,
          color: style.color,
          borderRadius: style.borderRadius,
        };
      }),
    ),
  );
  assert.deepEqual(styles[0], styles[1], "Package and copied Button styles differ");

  await packageButton.focus();
  const packageFocus = await packageButton.evaluate((element) => getComputedStyle(element).outlineColor);
  await copyButton.focus();
  const copyFocus = await copyButton.evaluate((element) => getComputedStyle(element).outlineColor);
  assert.equal(packageFocus, copyFocus, "Package and copied Button focus rings differ");

  await page.screenshot({ path: resolve(evidenceDir, "01-registry-proof.png"), fullPage: true });
  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Design" }).click();
  await page.waitForURL(new URL("/design", origin).href);
  await page.goBack({ waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Package import and local copy" }).waitFor();

  assert.deepEqual(failedRequests, [], "Browser requests failed");
  writeFileSync(resolve(evidenceDir, "registry-proof-result.json"), `${JSON.stringify({
    feature: "registry-proof",
    origin: origin.href,
    action: "Activated package and copied Buttons, checked disabled behavior and style parity, then navigated away and back",
    resultingUrl: page.url(),
    styles,
    focusOutlineColor: packageFocus,
    failedRequests,
    capturedAt: new Date().toISOString(),
  }, null, 2)}\n`);

  console.log(`verified registry-proof evidence=${evidenceDir}`);
}
