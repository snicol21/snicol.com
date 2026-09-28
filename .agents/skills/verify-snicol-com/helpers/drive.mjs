#!/usr/bin/env node

import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const runId = process.env.SNICOL_VERIFY_RUN_ID ?? "manual";
assert.match(runId, /^[a-zA-Z0-9._-]+$/, "SNICOL_VERIFY_RUN_ID contains unsupported characters");

const feature = process.env.SNICOL_VERIFY_FEATURE ?? "home-portfolio";
assert(
  feature === "home-portfolio" || feature === "design" || feature === "registry-proof",
  `Unknown SNICOL_VERIFY_FEATURE "${feature}". Use "home-portfolio", "design", or "registry-proof".`,
);

const configuredOrigin = process.env.SNICOL_VERIFY_ORIGIN;
const state = configuredOrigin
  ? null
  : JSON.parse(readFileSync(resolve(root, ".verify-snicol", "runtime", runId, "state.json"), "utf8"));
const defaultPort = feature === "home-portfolio" ? state?.ports.proxy : state?.ports.design;
const origin = new URL(configuredOrigin ?? `http://127.0.0.1:${defaultPort}`);
assert.match(origin.protocol, /^https?:$/, "SNICOL_VERIFY_ORIGIN must use HTTP or HTTPS");
const evidenceDir = resolve(root, ".verify-snicol", "evidence", runId);
mkdirSync(evidenceDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const failedRequests = [];
page.on("requestfailed", (request) => failedRequests.push(`${request.method()} ${request.url()}`));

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
  const traceName = feature === "home-portfolio" ? "action-trace.zip" : `${feature}-action-trace.zip`;
  await context.tracing.stop({ path: resolve(evidenceDir, traceName) });
  await browser.close();
}

async function driveHomePortfolio() {
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Ideas made clear, useful, and quietly memorable." }).waitFor();
  await page.screenshot({ path: resolve(evidenceDir, "01-home-before-action.png"), fullPage: true });

  const action = page.getByRole("link", { name: "Explore the work" });
  await action.click();
  await page.waitForURL(new URL("/portfolio", origin).href);
  await page.getByRole("heading", { name: "Useful things, made with care." }).waitFor();
  await page.getByRole("heading", { name: "Field Notes" }).waitFor();
  await page.screenshot({ path: resolve(evidenceDir, "02-portfolio-after-action.png"), fullPage: true });

  assert.deepEqual(failedRequests, [], "Browser requests failed");
  writeFileSync(resolve(evidenceDir, "result.json"), `${JSON.stringify({
    feature: "home-to-portfolio",
    origin: origin.href,
    action: "Clicked the Explore the work link on the home page",
    resultingUrl: page.url(),
    resultingHeading: await page.getByRole("heading", { level: 1 }).textContent(),
    visibleProject: await page.getByRole("heading", { name: "Field Notes" }).textContent(),
    sideEffects: "None expected. This read-only navigation changes only the browser URL and document.",
    failedRequests,
    capturedAt: new Date().toISOString(),
  }, null, 2)}\n`);

  console.log(`verified home-to-portfolio evidence=${evidenceDir}`);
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
