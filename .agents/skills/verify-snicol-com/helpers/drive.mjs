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
    feature === "design" ||
    feature === "registry-proof",
  `Unknown SNICOL_VERIFY_FEATURE "${feature}". Use "home", "design", or "registry-proof".`,
);

const configuredOrigin = process.env.SNICOL_VERIFY_ORIGIN;
const state = configuredOrigin
  ? null
  : JSON.parse(readFileSync(resolve(root, ".verify-snicol", "runtime", runId, "state.json"), "utf8"));
const homeFeature = feature === "home" || feature === "home-portfolio";
const defaultPort = homeFeature ? state?.ports.proxy : state?.ports.design;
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
page.on("requestfailed", (request) => failedRequests.push(`${request.method()} ${request.url()}`));
page.on("console", (message) => {
  if (message.type() !== "error") return;
  if (/WebSocket connection.*\/_next\/hmr/.test(message.text())) {
    developmentTransportErrors.push(message.text());
    return;
  }
  consoleErrors.push(message.text());
});
page.on("pageerror", (error) => pageErrors.push(error.message));

await context.tracing.start({ screenshots: true, snapshots: true });
try {
  if (feature === "design") {
    await driveDesign();
  } else if (feature === "registry-proof") {
    await driveRegistryProof();
  } else {
    await driveHomePortfolio();
  }
} finally {
  const traceName = homeFeature ? "action-trace.zip" : `${feature}-action-trace.zip`;
  await context.tracing.stop({ path: resolve(evidenceDir, traceName) });
  await browser.close();
}

async function driveHomePortfolio() {
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  const heading = page.getByRole("heading", {
    name: "Ideas made clear, useful, and quietly memorable.",
  });
  await heading.waitFor();

  const expectedText = [
    "Snicol",
    "View portfolio",
    "Independent maker",
    "Ideas made clear, useful, and quietly memorable.",
    "Snicol is a small digital home for experiments, selected work, and the details that make products feel considered.",
    "Explore the work",
    "Home display",
    "Display follows your system theme.",
    "Follow system",
    "Use light",
    "Use dark",
    "A few things I care about",
    "Thoughtful interfaces",
    "Small, useful tools",
    "Work that stays human",
    "Based in the small moments.",
    "© 2026 Snicol",
  ];
  const pageText = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  for (const text of expectedText) {
    assert(pageText.includes(text), `Home page is missing preserved copy: ${text}`);
  }
  assert.equal(await page.title(), "Snicol | Independent maker");
  assert.equal(
    await page.locator('meta[name="description"]').getAttribute("content"),
    "A small digital home for experiments and selected work.",
  );
  assert.equal(await page.getByRole("link", { name: "View portfolio" }).getAttribute("href"), "/portfolio");
  assert.equal(await page.getByRole("link", { name: "Explore the work" }).getAttribute("href"), "/portfolio");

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
    "View portfolio",
    "Explore the work",
    "Follow system",
  ]);
  await page.screenshot({ path: resolve(evidenceDir, "home-keyboard.png"), fullPage: true });

  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    null,
    "System preference must not force a data-theme value",
  );
  await page.getByRole("radio", { name: "Use dark" }).click();
  const pointerState = await readDisplayState("Dark theme is on.");
  assert.equal(pointerState.dataTheme, "dark");
  assert.equal(pointerState.checked, "true");
  assert.equal(pointerState.storedPreference, "dark");
  await page.waitForTimeout(250);
  await page.screenshot({ path: resolve(evidenceDir, "home-interaction-pointer.png"), fullPage: true });
  await page.screenshot({ path: resolve(evidenceDir, "home-dark.png"), fullPage: true });

  await page.getByRole("radio", { name: "Follow system" }).click();
  const systemControl = page.getByRole("radio", { name: "Follow system" });
  await systemControl.focus();
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(
    () => document.activeElement?.textContent?.trim() === "Use dark",
  );
  await page.keyboard.press("Space");
  const keyboardState = await readDisplayState("Dark theme is on.");
  assert.deepEqual(keyboardState, pointerState, "Pointer and keyboard display states differ");
  await page.screenshot({ path: resolve(evidenceDir, "home-interaction-keyboard.png"), fullPage: true });

  await page.reload({ waitUntil: "networkidle" });
  const persistedState = await readDisplayState("Dark theme is on.");
  assert.deepEqual(persistedState, pointerState, "Dark preference did not survive reload");

  await page.getByRole("radio", { name: "Use light" }).click();
  const lightState = await readDisplayState("Light theme is on.");
  assert.equal(lightState.dataTheme, "light");
  assert.equal(lightState.checked, "true");
  assert.equal(lightState.storedPreference, "light");
  assert.notEqual(
    lightState.background,
    pointerState.background,
    "Light and dark frame backgrounds must differ",
  );
  assert.notEqual(
    lightState.foreground,
    pointerState.foreground,
    "Light and dark frame text colors must differ",
  );
  await page.waitForTimeout(250);
  await page.screenshot({ path: resolve(evidenceDir, "home-light.png"), fullPage: true });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.screenshot({ path: resolve(evidenceDir, "home-reduced-motion.png"), fullPage: true });
  assert.equal(
    await page
      .locator('[data-slot="toggle-group-item"]')
      .first()
      .evaluate((element) => getComputedStyle(element).transitionDuration),
    "0s",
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
  await page.screenshot({ path: resolve(evidenceDir, "home-mobile.png"), fullPage: true });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("link", { name: "Explore the work" }).click();
  await page.waitForURL(new URL("/portfolio", origin).href);
  await page.getByRole("heading", { name: "Useful things, made with care." }).waitFor();
  await page.getByRole("heading", { name: "Field Notes" }).waitFor();
  await page.screenshot({ path: resolve(evidenceDir, "02-portfolio-after-action.png"), fullPage: true });
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.waitForURL(new URL("/", origin).href);
  await heading.waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "light",
    "Home display preference did not apply after returning from portfolio",
  );
  await page.screenshot({ path: resolve(evidenceDir, "home-cross-app.png"), fullPage: true });

  const hydrationErrors = consoleErrors.filter((message) => /hydrat/i.test(message));

  assert.deepEqual(failedRequests, [], "Browser requests failed");
  assert.deepEqual(consoleErrors, [], "Browser console errors occurred");
  assert.deepEqual(pageErrors, [], "Uncaught page errors occurred");
  assert.deepEqual(hydrationErrors, [], "Hydration errors occurred");
  await page.screenshot({ path: resolve(evidenceDir, "home-clean-runtime.png"), fullPage: true });
  writeFileSync(resolve(evidenceDir, "result.json"), `${JSON.stringify({
    feature: "home-design-system",
    origin: origin.href,
    action: "Verified home content and focus order, selected dark mode with pointer and keyboard, checked persisted dark and explicit light states, reduced motion, mobile width, then navigated to portfolio and home",
    resultingUrl: page.url(),
    resultingHeading: await page.getByRole("heading", { level: 1 }).textContent(),
    focusOrder,
    pointerState,
    keyboardState,
    persistedState,
    lightState,
    mobileWidth,
    sideEffects: "The display preference is stored in localStorage under snicol-design-theme and changes only document theme rendering.",
    failedRequests,
    consoleErrors,
    developmentTransportErrors,
    pageErrors,
    hydrationErrors,
    capturedAt: new Date().toISOString(),
  }, null, 2)}\n`);

  console.log(`verified home-design-system evidence=${evidenceDir}`);

  async function readDisplayState(status) {
    const selected = page.getByRole("radio", {
      name: status.startsWith("Dark") ? "Use dark" : "Use light",
    });
    const colors = await page.locator(".console-frame").evaluate((element) => {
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
      checked: await selected.getAttribute("aria-checked"),
      status: await page.getByText(status).textContent(),
      storedPreference: await page.evaluate(() =>
        window.localStorage.getItem("snicol-design-theme"),
      ),
      ...colors,
    };
  }
}

async function driveDesign() {
  await page.goto(new URL("/design", origin).href, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "The design catalog for @snicol/ui" }).waitFor();
  await page.screenshot({ path: resolve(evidenceDir, "01-design-overview.png"), fullPage: true });

  await page.getByRole("radio", { name: "Dark theme" }).click();
  const themeAfterDark = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  assert.equal(themeAfterDark, "dark", "Theme toggle did not set data-theme=dark");
  await page.screenshot({ path: resolve(evidenceDir, "02-design-theme-dark.png"), fullPage: true });

  await page.getByRole("tab", { name: "Density" }).click();
  await page.getByRole("tabpanel", { name: "Density" }).waitFor();
  await page.screenshot({ path: resolve(evidenceDir, "03-design-tabs-density.png") });

  await page.goto(new URL("/design/catalog/tooltip", origin).href, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Tooltip", level: 1 }).waitFor();
  await page.screenshot({ path: resolve(evidenceDir, "04-design-catalog-tooltip.png"), fullPage: true });

  assert.deepEqual(failedRequests, [], "Browser requests failed");
  writeFileSync(resolve(evidenceDir, "design-result.json"), `${JSON.stringify({
    feature: "design-catalog",
    origin: origin.href,
    action: "Loaded /design, switched the theme ToggleGroup to dark, switched Tabs to Density, then opened the /design/catalog/tooltip route",
    resultingUrl: page.url(),
    themeAfterDark,
    sideEffects: "The theme preference is written to localStorage on this origin only; no server-side or cross-app state changes.",
    failedRequests,
    capturedAt: new Date().toISOString(),
  }, null, 2)}\n`);

  console.log(`verified design-catalog evidence=${evidenceDir}`);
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
