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
  feature === "home-portfolio" || feature === "design",
  `Unknown SNICOL_VERIFY_FEATURE "${feature}". Use "home-portfolio" or "design".`,
);

const configuredOrigin = process.env.SNICOL_VERIFY_ORIGIN;
const state = configuredOrigin
  ? null
  : JSON.parse(readFileSync(resolve(root, ".verify-snicol", "runtime", runId, "state.json"), "utf8"));
const defaultPort = feature === "design" ? state?.ports.design : state?.ports.proxy;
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
  } else {
    await driveHomePortfolio();
  }
} finally {
  const traceName = feature === "design" ? "design-action-trace.zip" : "action-trace.zip";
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
