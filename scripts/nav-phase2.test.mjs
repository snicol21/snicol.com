import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { chromium } from "playwright";

const root = new URL("..", import.meta.url).pathname;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHttp(url) {
  const deadline = Date.now() + 60000;
  let last = "down";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status > 0) return;
      last = String(response.status);
    } catch (error) {
      last = error instanceof Error ? error.name : "error";
    }
    await sleep(200);
  }
  throw new Error(`${url} did not answer (${last})`);
}

function startHome(port) {
  const production = existsSync(`${root}/apps/home/.next/BUILD_ID`);
  const child = spawn("pnpm", ["exec", "next", production ? "start" : "dev", "-p", String(port)], {
    cwd: `${root}/apps/home`,
    detached: true,
    env: process.env,
    stdio: "ignore",
  });
  child.unref();
  return child;
}

function stopChild(child) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    try {
      child.kill("SIGTERM");
    } catch {
      // The process already exited.
    }
  }
}

async function overflowPx(page) {
  return page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth));
}

test("home directory and signed-in Account menu stay compact and public", async () => {
  const port = 38100 + (process.pid % 400);
  const origin = (process.env.NAV_PHASE2_ORIGIN ?? `http://127.0.0.1:${port}`).replace(/\/$/, "");
  const home = process.env.NAV_PHASE2_ORIGIN ? null : startHome(port);
  const browser = await chromium.launch();
  try {
    await waitForHttp(`${origin}/`);
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${origin}/`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector(".directory-tile") !== null);
    assert.equal(await page.locator(".site-shell-account-button").count(), 0);
    assert.equal(await page.locator(".directory a[href='/login'], .directory a[href='/notes'], .directory a[href='/admin']").count(), 0);
    assert.deepEqual(
      await page.locator(".directory-tile h2").evaluateAll((nodes) => nodes.map((node) => node.textContent)),
      ["Writing", "Work & Apps", "About"],
    );
    const signedOutHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    assert.ok(signedOutHeight <= 1900, `signed-out 1280 height ${signedOutHeight}`);
    assert.equal(await overflowPx(page), 0);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForFunction(() => window.innerWidth === 375);
    const signedOutMobile = await page.evaluate(() => document.documentElement.scrollHeight);
    assert.ok(signedOutMobile <= 2800, `signed-out 375 height ${signedOutMobile}`);
    assert.equal(await overflowPx(page), 0);

    await page.route("**/api/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "cache-control": "private, no-store" },
        body: '{"signedIn":true}',
      });
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${origin}/`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector(".site-shell-account-button") !== null);
    const signedInHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    assert.equal(signedInHeight, signedOutHeight);
    assert.equal(await page.locator(".directory a[href='/notes'], .directory a[href='/login']").count(), 0);

    const trigger = page.getByRole("button", { name: "Account menu" });
    const triggerBox = await trigger.boundingBox();
    assert.ok(triggerBox && triggerBox.height >= 44, `account trigger height ${triggerBox?.height}`);
    await trigger.click();
    await page.waitForFunction(() => {
      const button = document.querySelector(".site-shell-account-button");
      return button instanceof HTMLElement && button.getAttribute("aria-expanded") === "true";
    });
    assert.deepEqual(
      await page.locator(".site-shell-account-menu a").evaluateAll((nodes) =>
        nodes.map((node) => [node.textContent, node.getAttribute("href")]),
      ),
      [
        ["Notes", "/notes"],
        ["Journal", "/journal"],
        ["Admin", "/admin"],
        ["Security", "/account/security"],
        ["CMS", "/cms"],
      ],
    );
    assert.equal(await page.locator('.site-shell-account-menu form[action="/logout"][method="post"]').count(), 1);
    const menuBox = await page.locator(".site-shell-account-menu").boundingBox();
    assert.ok(menuBox && menuBox.x + menuBox.width <= 1280, "account menu overflowed 1280");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => {
      const button = document.querySelector(".site-shell-account-button");
      return button instanceof HTMLElement && button.getAttribute("aria-expanded") === "false" && document.activeElement === button;
    });

    await page.setViewportSize({ width: 375, height: 812 });
    await trigger.click();
    await page.waitForFunction(() => document.querySelector(".site-shell-account-button")?.getAttribute("aria-expanded") === "true");
    const mobileMenu = await page.locator(".site-shell-account-menu").boundingBox();
    assert.ok(mobileMenu && mobileMenu.x >= 0 && mobileMenu.x + mobileMenu.width <= 375, "account menu overflowed 375");
    assert.equal(await overflowPx(page), 0);
    const itemHeights = await page.locator(".site-shell-account-menu a, .site-shell-account-menu button").evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().height),
    );
    assert.ok(itemHeights.every((height) => height >= 44), `account items ${itemHeights.join(",")}`);
  } finally {
    await browser.close();
    if (home) stopChild(home);
  }
});
