#!/usr/bin/env node

import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const runId = process.env.SNICOL_VERIFY_RUN_ID ?? "manual";
assert.match(runId, /^[a-zA-Z0-9._-]+$/, "SNICOL_VERIFY_RUN_ID contains unsupported characters");

const state = JSON.parse(readFileSync(resolve(root, ".verify-snicol", "runtime", runId, "state.json"), "utf8"));
const evidenceDir = resolve(root, ".verify-snicol", "evidence", runId);
mkdirSync(evidenceDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const failedRequests = [];
page.on("requestfailed", (request) => failedRequests.push(`${request.method()} ${request.url()}`));

await context.tracing.start({ screenshots: true, snapshots: true });
try {
  await page.goto(`http://127.0.0.1:${state.ports.proxy}/`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Ideas made clear, useful, and quietly memorable." }).waitFor();
  await page.screenshot({ path: resolve(evidenceDir, "01-home-before-action.png"), fullPage: true });

  const action = page.getByRole("link", { name: "Explore the work" });
  await action.click();
  await page.waitForURL(`http://127.0.0.1:${state.ports.proxy}/portfolio`);
  await page.getByRole("heading", { name: "Useful things, made with care." }).waitFor();
  await page.getByRole("heading", { name: "Field Notes" }).waitFor();
  await page.screenshot({ path: resolve(evidenceDir, "02-portfolio-after-action.png"), fullPage: true });

  assert.deepEqual(failedRequests, [], "Browser requests failed");
  writeFileSync(resolve(evidenceDir, "result.json"), `${JSON.stringify({
    feature: "home-to-portfolio",
    action: "Clicked the Explore the work link on the home page",
    resultingUrl: page.url(),
    resultingHeading: await page.getByRole("heading", { level: 1 }).textContent(),
    visibleProject: await page.getByRole("heading", { name: "Field Notes" }).textContent(),
    sideEffects: "None expected. This read-only navigation changes only the browser URL and document.",
    failedRequests,
    capturedAt: new Date().toISOString(),
  }, null, 2)}\n`);
} finally {
  await context.tracing.stop({ path: resolve(evidenceDir, "action-trace.zip") });
  await browser.close();
}

console.log(`verified home-to-portfolio evidence=${evidenceDir}`);
