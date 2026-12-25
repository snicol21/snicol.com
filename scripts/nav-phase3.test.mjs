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
  const deadline = Date.now() + 90000;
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

function startNext(app, port) {
  const production = existsSync(`${root}/apps/${app}/.next/BUILD_ID`);
  const child = spawn("pnpm", ["exec", "next", production ? "start" : "dev", "-p", String(port)], {
    cwd: `${root}/apps/${app}`,
    detached: true,
    env: process.env,
    stdio: "ignore",
  });
  child.unref();
  return child;
}

function startProxy(ports) {
  const child = spawn("node", ["scripts/proxy.mjs"], {
    cwd: root,
    detached: true,
    env: {
      ...process.env,
      HOME_PORT: String(ports.home),
      PORTFOLIO_PORT: String(ports.portfolio),
      DESIGN_PORT: String(ports.design),
      CONTENT_PORT: String(ports.content),
      PROXY_PORT: String(ports.proxy),
    },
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

async function setTheme(page, theme) {
  await page.evaluate((next) => {
    window.localStorage.setItem("snicol-design-theme", next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
  }, theme);
  await page.waitForFunction(
    (next) =>
      document.documentElement.getAttribute("data-theme") === next &&
      window.localStorage.getItem("snicol-design-theme") === next,
    theme,
  );
}

test("phase 3 navigation covers traversal, menu, command palette, and footer", async () => {
  const slot = 39100 + (process.pid % 300);
  const ports = {
    home: slot,
    portfolio: slot + 1,
    proxy: slot + 2,
    design: slot + 3,
    content: slot + 4,
  };
  const origin = (process.env.NAV_PHASE3_ORIGIN ?? `http://127.0.0.1:${ports.proxy}`).replace(/\/$/, "");
  const children = [];
  if (!process.env.NAV_PHASE3_ORIGIN) {
    children.push(startNext("home", ports.home));
    children.push(startNext("portfolio", ports.portfolio));
    children.push(startNext("design", ports.design));
    if (existsSync(`${root}/apps/content/.next/BUILD_ID`) || existsSync(`${root}/apps/content/.env.local`)) {
      children.push(startNext("content", ports.content));
    }
    children.push(startProxy(ports));
    await waitForHttp(`http://127.0.0.1:${ports.home}/`);
    await waitForHttp(`http://127.0.0.1:${ports.portfolio}/portfolio`);
    await waitForHttp(`http://127.0.0.1:${ports.design}/design`);
    await waitForHttp(`${origin}/`);
  }

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

    await page.goto(`${origin}/portfolio/automated-insights`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector('nav[aria-label="Project navigation"]') !== null);
    assert.equal(await page.locator(".page-traversal__previous").count(), 0);
    assert.equal(await page.getByRole("link", { name: "All projects" }).getAttribute("href"), "/portfolio");
    assert.equal(await page.locator(".page-traversal__next").count(), 1);

    await page.goto(`${origin}/portfolio/snicol-com`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector(".page-traversal__previous") !== null);
    assert.equal(await page.locator(".page-traversal__previous").count(), 1);
    assert.equal(await page.locator(".page-traversal__next").count(), 1);
    const traversalHeights = await page.locator(".page-traversal a").evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().height),
    );
    assert.ok(traversalHeights.every((height) => height >= 44), `traversal heights ${traversalHeights.join(",")}`);

    await page.goto(`${origin}/portfolio/nicol-family-story`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector('nav[aria-label="Project navigation"]') !== null);
    assert.equal(await page.locator(".page-traversal__next").count(), 1);
    assert.equal(await page.locator(".page-traversal__previous").count(), 1);

    await page.goto(`${origin}/portfolio/leisel-rose`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector('nav[aria-label="Project navigation"]') !== null);
    assert.equal(await page.locator(".page-traversal__next").count(), 0);
    assert.equal(await page.locator(".page-traversal__previous").count(), 1);

    await page.goto(`${origin}/design/motion`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector('nav[aria-label="Design navigation"]') !== null);
    assert.equal(await page.locator(".page-traversal__index").getAttribute("href"), "/design");
    assert.equal(await page.locator(".page-traversal__index").textContent(), "Back to Design");
    assert.equal(await page.locator(".page-traversal__previous").count(), 0);
    const motionCrumbs = await page.locator(".snicol-page-header__crumbs a").evaluateAll((nodes) =>
      nodes.map((node) => [node.textContent, node.getAttribute("href")]),
    );
    assert.deepEqual(motionCrumbs, [
      ["Home", "/"],
      ["Design", "/design"],
    ]);
    assert.equal(await page.locator(".snicol-page-header__crumbs").textContent().then((text) => text?.includes("Catalog")), false);

    await page.goto(`${origin}/design/catalog/button`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector('nav[aria-label="Design navigation"]') !== null);
    assert.equal(await page.locator(".page-traversal__previous").getAttribute("href"), "/design/motion");
    assert.equal(await page.locator(".page-traversal__index").getAttribute("href"), "/design");
    const buttonCrumbs = await page.locator(".snicol-page-header__crumbs").textContent();
    assert.equal(buttonCrumbs?.includes("Catalog"), false);
    assert.equal(await page.locator('.snicol-page-header__crumbs a[href="/design"]').count(), 1);

    await page.goto(`${origin}/`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector(".site-footer-heading") !== null);
    assert.deepEqual(
      await page.locator(".site-footer-heading").evaluateAll((nodes) => nodes.map((node) => node.textContent)),
      ["Writing", "Work & Apps", "About"],
    );
    assert.equal(await page.locator('.site-footer a[href="/login"]').count(), 0);
    for (const href of ["/notes", "/journal", "/admin", "/account/security", "/cms"]) {
      assert.equal(await page.locator(`.site-footer a[href="${href}"]`).count(), 0, href);
    }

    for (const width of [375, 390, 500, 1280]) {
      await page.setViewportSize({ width, height: width === 1280 ? 900 : 812 });
      await page.waitForFunction((next) => window.innerWidth === next, width);
      assert.equal(await overflowPx(page), 0, `overflow at ${width}`);
    }

    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForFunction(() => window.innerWidth === 375);
    const tapHeights = await page.locator(".site-footer-links a").evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().height),
    );
    assert.ok(tapHeights.every((height) => height >= 44), `footer taps ${tapHeights.join(",")}`);

    await page.route("**/api/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "cache-control": "private, no-store" },
        body: '{"signedIn":true}',
      });
    });
    await page.goto(`${origin}/`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector(".site-shell-account-button") !== null);
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.waitForFunction(() => document.querySelector("details.site-shell-menu-account") !== null);
    const details = page.locator("details.site-shell-menu-account");
    assert.equal(await details.getAttribute("open"), null);
    assert.equal(await details.locator("summary").textContent(), "Account");
    const drawer375 = await page.locator(".site-shell-menu").boundingBox();
    assert.ok(drawer375 && drawer375.height <= 760, `drawer 375 ${drawer375?.height}`);

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForFunction(() => window.innerWidth === 1280);
    const drawer1280 = await page.locator(".site-shell-menu").boundingBox();
    assert.ok(drawer1280 && drawer1280.height <= 780, `drawer 1280 ${drawer1280?.height}`);

    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Open command palette" }).click();
    await page.waitForFunction(() => document.querySelector(".site-command-dialog") !== null);
    await page.waitForFunction(() => document.querySelectorAll('.site-command-option-hint[href], .site-command-option').length > 0);
    const catalog = await page.evaluate(() => {
      const hints = [...document.querySelectorAll(".site-command-option-hint")].map((node) => node.textContent ?? "");
      return {
        projects: hints.filter((href) => href.startsWith("/portfolio/")).length,
        design: hints.filter((href) => href === "/design/motion" || href.startsWith("/design/catalog/")).length,
        groups: [...document.querySelectorAll(".site-command-group")].map((node) => node.textContent),
      };
    });
    assert.equal(catalog.projects, 8);
    assert.ok(catalog.design >= 8, `design pages ${catalog.design}`);
    assert.equal(catalog.groups.includes("Writing"), true);
    assert.equal(catalog.groups.includes("Work & Apps"), true);
    assert.equal(catalog.groups.includes("About"), true);

    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector(".site-command-dialog") === null);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForFunction(() => window.innerWidth === 375);
    await page.getByRole("button", { name: "Open command palette" }).click();
    await page.waitForFunction(() => document.querySelector(".site-command-dialog") !== null);
    await page.waitForFunction(() => document.querySelectorAll(".site-command-option-hint").length > 0);
    const hintClearance = await page.evaluate(() => {
      const dialog = document.querySelector(".site-command-dialog");
      if (!(dialog instanceof HTMLElement)) {
        return { ok: false, count: 0, minDelta: 0, maxDelta: 0, reason: "missing dialog" };
      }
      const dialogRect = dialog.getBoundingClientRect();
      const hints = [...document.querySelectorAll(".site-command-option-hint")].filter((node) => {
        if (!(node instanceof HTMLElement)) return false;
        const style = getComputedStyle(node);
        const rect = node.getBoundingClientRect();
        return (
          style.visibility !== "hidden" &&
          style.display !== "none" &&
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > dialogRect.top &&
          rect.top < dialogRect.bottom
        );
      });
      let minDelta = Number.POSITIVE_INFINITY;
      let maxDelta = Number.NEGATIVE_INFINITY;
      for (const hint of hints) {
        const hintRect = hint.getBoundingClientRect();
        const delta = dialogRect.right - hintRect.right;
        minDelta = Math.min(minDelta, delta);
        maxDelta = Math.max(maxDelta, delta);
        if (!(hintRect.right <= dialogRect.right - 8)) {
          return {
            ok: false,
            count: hints.length,
            minDelta,
            maxDelta,
            hint: hint.textContent,
            hintRight: hintRect.right,
            dialogRight: dialogRect.right,
          };
        }
      }
      return { ok: hints.length > 0, count: hints.length, minDelta, maxDelta };
    });
    assert.equal(hintClearance.ok, true, JSON.stringify(hintClearance));
    assert.ok(hintClearance.minDelta >= 8, `hint inset ${hintClearance.minDelta}`);

    await page.keyboard.press("Escape");
    await setTheme(page, "light");
  } finally {
    await browser.close();
    for (const child of children) stopChild(child);
  }
});
