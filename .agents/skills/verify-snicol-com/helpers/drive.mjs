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

async function drivePortfolio() {
  const indexUrl = new URL("/portfolio", origin);
  const detailUrl = new URL("/portfolio/projects/example", origin);
  await page.goto(indexUrl.href, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Useful things, made with care.", level: 1 }).waitFor();

  const expectedText = [
    "Snicol",
    "Home",
    "Work",
    "Design",
    "System",
    "Light",
    "Dark",
    "SELECTED PORTFOLIO",
    "Useful things, made with care.",
    "A small selection of digital products and systems shaped around people, not process.",
    "Projects",
    "Selected piece",
    "Field Notes",
    "A calmer way to collect observations, references, and next steps.",
    "Product",
    "Interface",
    "Open to thoughtful collaborations.",
    "Return home",
  ];
  const pageText = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  for (const text of expectedText) {
    assert(pageText.includes(text), `Portfolio is missing preserved copy: ${text}`);
  }
  assert.equal(await page.title(), "Portfolio | Snicol");
  assert.equal(
    await page.locator('meta[name="description"]').getAttribute("content"),
    "Selected digital products and systems by Snicol.",
  );
  const primaryNavigation = page.getByRole("navigation", { name: "Primary" });
  assert.equal(await page.getByRole("navigation").count(), 1, "Portfolio rendered duplicate navigation");
  assert.equal(await primaryNavigation.getByRole("link").count(), 3);
  for (const [label, path] of [
    ["Home", "/"],
    ["Work", "/portfolio"],
    ["Design", "/design"],
  ]) {
    assert.equal(
      await primaryNavigation.getByRole("link", { name: label, exact: true }).getAttribute("href"),
      path,
    );
  }
  const currentRoutes = primaryNavigation.locator('[aria-current="page"]');
  assert.equal(await currentRoutes.count(), 1, "Work must be the only current route");
  assert.equal((await currentRoutes.textContent())?.trim(), "Work");
  assert.equal(await page.getByRole("link", { name: "Snicol", exact: true }).getAttribute("href"), "/");
  const displayControl = page.locator(".site-shell-display");
  assert.equal(await displayControl.getAttribute("aria-label"), "Site display");
  assert.equal(await displayControl.getByRole("radio").count(), 3);

  const seedMark = page.locator('img[src*="seed-mark.svg"]');
  assert.equal(await seedMark.count(), 1, "Portfolio seed mark is missing");
  assert.equal(
    await seedMark.evaluate((image) => image.complete && image.naturalWidth > 0),
    true,
    "Portfolio seed mark did not load",
  );
  const disclosure = page.locator("summary").filter({ hasText: "Field Notes" });
  const details = page.locator("details.project-entry");
  const hiddenDetail = page.getByText("This small concept gives loose thoughts enough structure to become useful.");
  assert.equal(await details.count(), 1);
  assert.equal(await details.evaluate((element) => element.open), false);
  assert.match((await disclosure.innerText()).replace(/\s+/g, " ").trim(), /Field Notes.*A calmer way.*Product.*Interface/);
  const hiddenAction = page.getByRole("link", { name: "Open the case study" });
  assert.equal(await hiddenAction.isVisible(), false);
  assert.equal(await hiddenDetail.isVisible(), false);
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-desktop.png"), fullPage: true });

  await disclosure.click();
  const pointerState = await readDisclosureState();
  assert.equal(pointerState.open, true);
  assert.equal(pointerState.status, "Project details open");
  assert.equal(pointerState.detail, "This small concept gives loose thoughts enough structure to become useful.");
  assert.equal(pointerState.destination, "/portfolio/projects/example");
  assert.equal(pointerState.statusDotVisible, true);
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-pointer-open.png"), fullPage: true });

  await disclosure.click();
  assert.equal(await details.evaluate((element) => element.open), false);
  await disclosure.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("details.project-entry")?.open === true);
  const keyboardState = await readDisclosureState();
  assert.deepEqual(keyboardState, pointerState, "Pointer and keyboard disclosure states differ");
  assert.equal(
    await disclosure.evaluate((element) => document.activeElement === element),
    true,
    "Keyboard activation moved focus away from the summary",
  );
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-keyboard-open.png"), fullPage: true });

  const lightColors = await readPageColors();
  await disclosure.evaluate((element) => element.blur());
  await page.emulateMedia({ colorScheme: "dark" });
  const darkColors = await readPageColors();
  assert.notEqual(darkColors.background, lightColors.background, "Dark mode did not change the page background");
  assert.notEqual(darkColors.foreground, lightColors.foreground, "Dark mode did not change the page text");
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-dark.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "light" });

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
  const mobileShellRows = await page.locator(".site-shell-bar").evaluate((bar) => {
    const wordmark = bar.querySelector(".site-shell-wordmark").getBoundingClientRect();
    const navigation = bar.querySelector(".site-shell-nav").getBoundingClientRect();
    const display = bar.querySelector(".site-shell-display").getBoundingClientRect();
    return {
      navigationBelowWordmark: navigation.top >= wordmark.bottom,
      displayAlignedWithWordmark:
        Math.abs(wordmark.top + wordmark.height / 2 - display.top - display.height / 2) < 1,
    };
  });
  assert.equal(mobileShellRows.navigationBelowWordmark, true);
  assert.equal(mobileShellRows.displayAlignedWithWordmark, true);
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-mobile.png"), fullPage: true });

  await page.emulateMedia({ reducedMotion: "reduce" });
  const reducedMotion = await page.evaluate(() => ({
    preference: matchMedia("(prefers-reduced-motion: reduce)").matches,
    transitionDuration: getComputedStyle(document.querySelector("summary")).transitionDuration,
    animationName: getComputedStyle(document.querySelector("summary")).animationName,
  }));
  assert.equal(reducedMotion.preference, true);
  assert.equal(reducedMotion.transitionDuration, "0s");
  assert.equal(reducedMotion.animationName, "none");
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-reduced-motion.png"), fullPage: true });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 1000 });

  const crossAppTheme = { light: [], dark: [] };
  await displayControl.getByText("Light", { exact: true }).click();
  const lightPreference = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    stored: window.localStorage.getItem("snicol-design-theme"),
  }));
  assert.deepEqual(lightPreference, { theme: "light", stored: "light" });
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-light.png"), fullPage: true });
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await currentRoutes.count(), 1);
  assert.equal((await currentRoutes.textContent())?.trim(), "Work");
  assert.equal(
    await displayControl.getByRole("radio", { name: "Light theme" }).isChecked(),
    true,
  );
  await primaryNavigation.getByRole("link", { name: "Home", exact: true }).click();
  await page.waitForURL(new URL("/", origin).href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Software engineer with an eye for design and a passion for automation." }).waitFor();
  assert.equal((await primaryNavigation.locator('[aria-current="page"]').textContent())?.trim(), "Home");
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
  );
  assert.equal(await page.evaluate(() => window.localStorage.getItem("snicol-design-theme")), "light");
  assert.equal(
    await displayControl.getByRole("radio", { name: "Light theme" }).isChecked(),
    true,
  );
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-home-light.png"), fullPage: true });
  crossAppTheme.light.push({ route: "/", activeRoute: "Home", preference: "light" });
  await primaryNavigation.getByRole("link", { name: "Work", exact: true }).click();
  await page.waitForURL(indexUrl.href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Useful things, made with care." }).waitFor();
  assert.equal((await primaryNavigation.locator('[aria-current="page"]').textContent())?.trim(), "Work");
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
  );
  assert.equal(await page.evaluate(() => window.localStorage.getItem("snicol-design-theme")), "light");
  assert.equal(
    await displayControl.getByRole("radio", { name: "Light theme" }).isChecked(),
    true,
  );
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-work-light-persisted.png"), fullPage: true });
  crossAppTheme.light.push({ route: "/portfolio", activeRoute: "Work", preference: "light" });

  await displayControl.getByText("Dark", { exact: true }).click();
  const darkPreference = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    stored: window.localStorage.getItem("snicol-design-theme"),
  }));
  assert.deepEqual(darkPreference, { theme: "dark", stored: "dark" });
  await primaryNavigation.getByRole("link", { name: "Design", exact: true }).click();
  await page.waitForURL(new URL("/design", origin).href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "The design catalog for @snicol/ui" }).waitFor();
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
  await page.getByRole("heading", { name: "Useful things, made with care." }).waitFor();
  assert.equal((await primaryNavigation.locator('[aria-current="page"]').textContent())?.trim(), "Work");
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "dark",
  );
  assert.equal(await page.evaluate(() => window.localStorage.getItem("snicol-design-theme")), "dark");
  assert.equal(
    await displayControl.getByRole("radio", { name: "Dark theme" }).isChecked(),
    true,
  );
  crossAppTheme.dark.push({ route: "/portfolio", activeRoute: "Work", preference: "dark" });
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-dark-cross-app.png"), fullPage: true });

  assert.equal(await details.evaluate((element) => element.open), false);
  await disclosure.click();
  await hiddenAction.waitFor({ state: "visible" });
  await hiddenAction.click();
  await page.waitForURL(detailUrl.href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Field Notes", level: 1 }).waitFor();
  const detailNavigation = page.getByRole("navigation", { name: "Primary" });
  assert.equal(await page.getByRole("navigation").count(), 1, "Case study rendered duplicate navigation");
  assert.equal(await detailNavigation.locator('[aria-current="page"]').count(), 1);
  assert.equal(
    (await detailNavigation.locator('[aria-current="page"]').textContent())?.trim(),
    "Work",
  );
  const detailText = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  assert(detailText.includes("CASE STUDY"));
  assert(detailText.includes("A calmer way to collect observations, references, and next steps."));
  assert(detailText.includes("This small concept gives loose thoughts enough structure to become useful."));
  const article = page.getByRole("article");
  const allProjects = article.getByRole("link", { name: "All projects" });
  assert.equal(await allProjects.getAttribute("href"), "/portfolio");
  await page.screenshot({ path: resolve(evidenceDir, "portfolio-detail.png"), fullPage: true });

  await allProjects.click();
  await page.waitForURL(indexUrl.href);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { name: "Useful things, made with care.", level: 1 }).waitFor();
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
    assert.equal(focusAfterBack.href, "/portfolio/projects/example");
  } else if (focusAfterBack.tagName === "SUMMARY") {
    assert.match(focusAfterBack.label ?? "", /Field Notes/);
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

  async function readDisclosureState() {
    return {
      open: await details.evaluate((element) => element.open),
      label: (await disclosure.innerText()).replace(/\s+/g, " ").trim(),
      status: await page.getByText("Project details open").textContent(),
      detail: await page.getByText("This small concept gives loose thoughts enough structure to become useful.").textContent(),
      destination: await page.getByRole("link", { name: "Open the case study" }).getAttribute("href"),
      statusDotVisible: await page.locator(".status-dot").isVisible(),
    };
  }

  async function readPageColors() {
    return page.locator("body").evaluate((element) => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, foreground: style.color };
    });
  }
}

async function driveHomePortfolio() {
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  const heading = page.getByRole("heading", {
    name: "Software engineer with an eye for design and a passion for automation.",
  });
  await heading.waitFor();

  const expectedText = [
    "Snicol",
    "Home",
    "Work",
    "Design",
    "Spencer Nicol",
    "Software engineer with an eye for design and a passion for automation.",
    "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should.",
    "From Salt Lake City.",
    "See my work",
    "System",
    "Light",
    "Dark",
    "What I care about",
    "Turning messy data into something useful",
    "Automating the busywork",
    "Software that helps patients own their health data",
    "Salt Lake City, Utah",
    "© 2026 Spencer Nicol",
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
  assert.equal(await page.getByRole("navigation").count(), 1, "Home rendered a duplicate navigation");
  assert.equal(await primaryNavigation.getByRole("link").count(), 3);
  for (const [label, path] of [
    ["Home", "/"],
    ["Work", "/portfolio"],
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
    await page.getByRole("link", { name: "Snicol", exact: true }).getAttribute("href"),
    "/",
  );
  const displayControl = page.locator(".site-shell-display");
  assert.equal(await displayControl.getAttribute("aria-label"), "Site display");
  assert.equal(await displayControl.getByRole("radio").count(), 3);
  assert.equal(await page.title(), "Spencer Nicol | Software engineer");
  assert.equal(
    await page.locator('meta[name="description"]').getAttribute("content"),
    "Spencer Nicol is a software engineer in Salt Lake City with an eye for design and a passion for automation.",
  );
  assert.equal(await page.getByRole("link", { name: "See my work" }).getAttribute("href"), "/work");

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
    await noJavaScriptPage.getByRole("link", { name: "Snicol", exact: true }).click();
    await noJavaScriptPage.waitForURL(new URL("/", origin).href);
    const noJavaScriptNavigation = noJavaScriptPage.getByRole("navigation", { name: "Primary" });
    await noJavaScriptNavigation.getByRole("link", { name: "Work", exact: true }).click();
    await noJavaScriptPage.waitForURL(new URL("/portfolio", origin).href);
    await noJavaScriptPage.getByRole("heading", { name: "Useful things, made with care." }).waitFor();
    await noJavaScriptPage.getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Home", exact: true }).click();
    await noJavaScriptPage.waitForURL(new URL("/", origin).href);
    await noJavaScriptPage.getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Design", exact: true }).click();
    await noJavaScriptPage.waitForURL(new URL("/design", origin).href);
    await noJavaScriptPage.getByRole("heading", { name: "The design catalog for @snicol/ui" }).waitFor();
    await noJavaScriptPage.goBack({ waitUntil: "networkidle" });
    await noJavaScriptPage.waitForURL(new URL("/", origin).href);
  } finally {
    await noJavaScriptContext.close();
  }

  await page.screenshot({ path: resolve(evidenceDir, "home-desktop.png"), fullPage: true });
  await page.screenshot({ path: resolve(evidenceDir, "01-home-before-action.png"), fullPage: true });

  await page.locator("body").focus();
  const focusOrder = [];
  for (let index = 0; index < 4; index += 1) {
    await page.keyboard.press("Tab");
    focusOrder.push(
      await page.evaluate(() => {
        const active = document.activeElement;
        return active?.textContent?.trim() || active?.getAttribute("aria-label") || "";
      }),
    );
  }
  assert.deepEqual(focusOrder, [
    "Snicol",
    "Home",
    "Work",
    "Design",
  ]);
  await page.screenshot({ path: resolve(evidenceDir, "home-keyboard.png"), fullPage: true });

  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    null,
    "System preference must not force a data-theme value",
  );
  await displayControl.getByText("Dark", { exact: true }).click();
  const pointerState = await readDisplayState("dark");
  assert.equal(pointerState.dataTheme, "dark");
  assert.equal(pointerState.checked, true);
  assert.equal(pointerState.storedPreference, "dark");
  await page.waitForTimeout(250);
  await page.screenshot({ path: resolve(evidenceDir, "home-interaction-pointer.png"), fullPage: true });
  await page.screenshot({ path: resolve(evidenceDir, "home-dark.png"), fullPage: true });

  await displayControl.getByText("System", { exact: true }).click();
  const systemControl = displayControl.getByRole("radio", { name: "Match system theme" });
  await systemControl.focus();
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "Dark theme",
  );
  await page.keyboard.press("Space");
  const keyboardState = await readDisplayState("dark");
  assert.deepEqual(keyboardState, pointerState, "Pointer and keyboard display states differ");
  await page.screenshot({ path: resolve(evidenceDir, "home-interaction-keyboard.png"), fullPage: true });

  await page.reload({ waitUntil: "networkidle" });
  const persistedState = await readDisplayState("dark");
  assert.deepEqual(persistedState, pointerState, "Dark preference did not survive reload");

  await displayControl.getByText("Light", { exact: true }).click();
  const lightState = await readDisplayState("light");
  assert.equal(lightState.dataTheme, "light");
  assert.equal(lightState.checked, true);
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
  await page.screenshot({ path: resolve(evidenceDir, "home-reduced-motion.png"), fullPage: true });
  assert.equal(
    await page
      .locator(".site-shell-display-label")
      .first()
      .evaluate((element) => getComputedStyle(element).transitionDuration),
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
  const mobileShellRows = await page.locator(".site-shell-bar").evaluate((bar) => {
    const wordmark = bar.querySelector(".site-shell-wordmark").getBoundingClientRect();
    const navigation = bar.querySelector(".site-shell-nav").getBoundingClientRect();
    const display = bar.querySelector(".site-shell-display").getBoundingClientRect();
    return {
      navigationBelowWordmark: navigation.top >= wordmark.bottom,
      displayAlignedWithWordmark:
        Math.abs(wordmark.top + wordmark.height / 2 - display.top - display.height / 2) < 1,
    };
  });
  assert.equal(mobileShellRows.navigationBelowWordmark, true);
  assert.equal(mobileShellRows.displayAlignedWithWordmark, true);
  await page.screenshot({ path: resolve(evidenceDir, "home-mobile.png"), fullPage: true });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await primaryNavigation.getByRole("link", { name: "Work", exact: true }).click();
  await page.waitForURL(new URL("/portfolio", origin).href);
  await page.getByRole("heading", { name: "Useful things, made with care." }).waitFor();
  await page.getByRole("heading", { name: "Field Notes" }).waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
    "Site display preference did not apply on portfolio",
  );
  await page.screenshot({ path: resolve(evidenceDir, "02-portfolio-after-action.png"), fullPage: true });
  await page.getByRole("link", { name: "Home", exact: true }).click();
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
  await page.getByRole("heading", { name: "The design catalog for @snicol/ui" }).waitFor();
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
    const selected = page.getByRole("radio", {
      name: preference === "dark" ? "Dark theme" : "Light theme",
    });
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
      checked: await selected.isChecked(),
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
  await page.getByRole("heading", { name: "Software engineer with an eye for design and a passion for automation." }).waitFor();
  const homeShell = await assertSharedShell("Home");

  await page.locator(".site-shell-display").getByText("Light", { exact: true }).click();
  await assertDisplayPreference("light");
  await page.screenshot({ path: resolve(evidenceDir, "design-light.png"), fullPage: true });

  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Work", exact: true }).click();
  await page.waitForURL(new URL("/portfolio", origin).href);
  await page.getByRole("heading", { name: "Useful things, made with care." }).waitFor();
  const workShell = await assertSharedShell("Work", homeShell);
  await assertDisplayPreference("light");

  const disclosure = page.locator("summary").filter({ hasText: "Field Notes" });
  await disclosure.click();
  await page.getByRole("link", { name: "Open the case study" }).click();
  await page.waitForURL(new URL("/portfolio/projects/example", origin).href);
  await page.getByRole("heading", { name: "Field Notes", level: 1 }).waitFor();
  const detailShell = await assertSharedShell("Work", homeShell);
  await assertDisplayPreference("light");

  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Design", exact: true }).click();
  await page.waitForURL(new URL("/design", origin).href);
  await page.getByRole("heading", { name: "The design catalog for @snicol/ui" }).waitFor();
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

  await page.locator(".site-shell-display").getByText("Dark", { exact: true }).click();
  const darkState = await assertDisplayPreference("dark");
  await page.screenshot({ path: resolve(evidenceDir, "design-dark.png"), fullPage: true });

  await page.getByRole("link", { name: "Tooltip" }).click();
  await page.waitForURL(new URL("/design/catalog/tooltip", origin).href);
  await page.getByRole("heading", { name: "Tooltip", level: 1 }).waitFor();
  await assertSharedShell("Design", homeShell);
  await assertDisplayPreference("dark");
  assert.equal(await page.getByRole("link", { name: "Back to catalog" }).getAttribute("href"), "/design");
  await page.screenshot({ path: resolve(evidenceDir, "design-catalog-detail.png"), fullPage: true });

  await page.getByRole("link", { name: "Back to catalog" }).click();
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
  await page.getByRole("heading", { name: "The design catalog for @snicol/ui" }).waitFor();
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
  const primaryNavigation = page.getByRole("navigation", { name: "Primary" });
  const labels = await primaryNavigation.getByRole("link").evaluateAll((links) =>
    links.map((link) => link.textContent.trim()),
  );
  assert.deepEqual(labels, ["Home", "Work", "Design"], "Route labels or order changed");
  assert.equal(await page.getByRole("link", { name: "Snicol", exact: true }).getAttribute("href"), "/");

  const currentRoutes = primaryNavigation.locator('[aria-current="page"]');
  assert.equal(await currentRoutes.count(), 1, `Expected exactly one current route for ${activeLabel}`);
  assert.equal((await currentRoutes.textContent())?.trim(), activeLabel);

  const displayControl = page.locator(".site-shell-display");
  assert.equal(await displayControl.count(), 1, "Expected one shared display control");
  assert.equal(await displayControl.getByRole("radio").count(), 3, "Display control should expose three choices");
  assert.equal(await page.getByRole("radiogroup", { name: "Site display" }).count(), 1);

  const geometry = await page.locator(".site-shell-bar").evaluate((bar) => {
    const rect = bar.getBoundingClientRect();
    const style = getComputedStyle(bar);
    const wordmark = bar.querySelector(".site-shell-wordmark").getBoundingClientRect();
    const navigation = bar.querySelector(".site-shell-nav").getBoundingClientRect();
    const display = bar.querySelector(".site-shell-display").getBoundingClientRect();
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

  assert.equal(geometry.wordmarkText, "Snicol");
  if (expectedGeometry && geometry.width === expectedGeometry.width) {
    assert.equal(geometry.height, expectedGeometry.height, "Shell bar height changed across routes");
    assert.equal(geometry.borderBottomWidth, expectedGeometry.borderBottomWidth, "Shell border changed across routes");
    assert.equal(geometry.wordmarkTop, expectedGeometry.wordmarkTop, "Shell wordmark geometry changed across routes");
    assert.equal(geometry.navTop, expectedGeometry.navTop, "Shell navigation geometry changed across routes");
    assert.equal(geometry.displayTop, expectedGeometry.displayTop, "Shell display geometry changed across routes");
  }
  return geometry;
}

async function assertDisplayPreference(preference) {
  const label = preference === "dark" ? "Dark theme" : preference === "light" ? "Light theme" : "Match system theme";
  const selected = page.getByRole("radio", { name: label });
  const state = await page.evaluate(() => ({
    dataTheme: document.documentElement.getAttribute("data-theme"),
    storedPreference: window.localStorage.getItem("snicol-design-theme"),
  }));
  assert.equal(await selected.isChecked(), true, `${preference} should be checked`);
  assert.equal(state.storedPreference, preference);
  assert.equal(state.dataTheme, preference === "system" ? null : preference);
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
  await page.getByRole("link", { name: "Back to design catalog" }).click();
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
