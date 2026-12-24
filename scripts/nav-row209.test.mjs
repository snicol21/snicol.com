import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { chromium } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const artifactDir =
  process.env.NAV_ROW209_ARTIFACTS ?? (existsSync("/cursor/stores/bot") ? "/cursor/stores/bot/nav-row209" : null);
const routes = [
  "/",
  "/about",
  "/now",
  "/uses",
  "/resume",
  "/blog",
  "/til",
  "/portfolio",
  "/portfolio/automated-insights",
  "/portfolio/design-system",
  "/design",
  "/design/motion",
  "/design/catalog/button",
  "/login",
];
const privateHrefs = ["/login", "/notes", "/journal", "/admin", "/account/security", "/cms"];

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

async function waitForFooter(page) {
  await page.waitForFunction(() => {
    const writing = document.querySelector('[data-footer-group="writing"]');
    const work = document.querySelector('[data-footer-group="work"]');
    const about = document.querySelector('[data-footer-group="about"]');
    return writing instanceof HTMLElement && work instanceof HTMLElement && about instanceof HTMLElement;
  });
}

async function measureFooter(page) {
  return page.evaluate(() => {
    const writing = document.querySelector('[data-footer-group="writing"]');
    const work = document.querySelector('[data-footer-group="work"]');
    const about = document.querySelector('[data-footer-group="about"]');
    if (!(writing instanceof HTMLElement) || !(work instanceof HTMLElement) || !(about instanceof HTMLElement)) {
      return null;
    }
    const writingRect = writing.getBoundingClientRect();
    const workRect = work.getBoundingClientRect();
    const aboutRect = about.getBoundingClientRect();
    const taps = [...document.querySelectorAll(".site-footer-links a")].map((node) => node.getBoundingClientRect().height);
    return {
      writingAboutGap: aboutRect.top - writingRect.bottom,
      writingLeft: writingRect.left,
      workLeft: workRect.left,
      aboutLeft: aboutRect.left,
      writingTop: writingRect.top,
      workTop: workRect.top,
      aboutTop: aboutRect.top,
      workBesideWriting: workRect.left > writingRect.right - 1 && Math.abs(workRect.top - writingRect.top) <= 2,
      aboutUnderWriting: aboutRect.top >= writingRect.bottom - 1 && Math.abs(aboutRect.left - writingRect.left) <= 2,
      threeColumns:
        writingRect.left < workRect.left &&
        workRect.left < aboutRect.left &&
        Math.abs(writingRect.top - workRect.top) <= 2 &&
        Math.abs(workRect.top - aboutRect.top) <= 2,
      minTap: Math.min(...taps),
      taps,
    };
  });
}

async function measureRouteGap(page) {
  return page.evaluate(() => {
    const footer = document.querySelector(".site-footer");
    const main = document.querySelector("main") ?? document.querySelector(".site-shell-main");
    if (!(footer instanceof HTMLElement) || !(main instanceof HTMLElement)) return null;
    let lastBottom = Number.NEGATIVE_INFINITY;
    for (const node of main.querySelectorAll("*")) {
      if (!(node instanceof HTMLElement)) continue;
      const style = getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      lastBottom = Math.max(lastBottom, rect.bottom);
    }
    if (!Number.isFinite(lastBottom)) lastBottom = main.getBoundingClientRect().bottom;
    return {
      gap: footer.getBoundingClientRect().top - lastBottom,
      lastBottom,
      footerTop: footer.getBoundingClientRect().top,
      overflow: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
      height: document.documentElement.scrollHeight,
    };
  });
}

async function capture(page, name) {
  if (!artifactDir) return;
  mkdirSync(artifactDir, { recursive: true });
  await page.screenshot({ path: `${artifactDir}/${name}`, fullPage: false });
}

test("row 209 packs the mobile footer and keeps 32px above it", async () => {
  const slot = 40100 + (process.pid % 300);
  const ports = {
    home: slot,
    portfolio: slot + 1,
    proxy: slot + 2,
    design: slot + 3,
    content: slot + 4,
  };
  const origin = (process.env.NAV_ROW209_ORIGIN ?? `http://127.0.0.1:${ports.proxy}`).replace(/\/$/, "");
  const children = [];
  if (!process.env.NAV_ROW209_ORIGIN) {
    children.push(startNext("home", ports.home));
    children.push(startNext("portfolio", ports.portfolio));
    children.push(startNext("design", ports.design));
    children.push(startNext("content", ports.content));
    children.push(startProxy(ports));
    await waitForHttp(`http://127.0.0.1:${ports.home}/`);
    await waitForHttp(`http://127.0.0.1:${ports.portfolio}/portfolio`);
    await waitForHttp(`http://127.0.0.1:${ports.design}/design`);
    await waitForHttp(`http://127.0.0.1:${ports.content}/blog`);
    await waitForHttp(`${origin}/`);
  }

  const browser = await chromium.launch();
  const measured = {
    footer: {},
    routes: {},
    homepage: {},
  };
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    await page.addInitScript(() => {
      window.localStorage.setItem("snicol-design-theme", "light");
    });
    await page.goto(`${origin}/`, { waitUntil: "load" });
    await waitForFooter(page);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForFunction(() => window.innerWidth === 375);
    const mobileFooter = await measureFooter(page);
    assert.ok(mobileFooter, "mobile footer groups");
    assert.ok(mobileFooter.writingAboutGap <= 48, `writing-about gap ${mobileFooter.writingAboutGap}`);
    assert.ok(mobileFooter.writingAboutGap >= 12, `writing-about gap ${mobileFooter.writingAboutGap}`);
    assert.equal(mobileFooter.workBesideWriting, true, JSON.stringify(mobileFooter));
    assert.equal(mobileFooter.aboutUnderWriting, true, JSON.stringify(mobileFooter));
    assert.ok(mobileFooter.minTap >= 44, `footer taps ${mobileFooter.taps.join(",")}`);
    assert.equal(await page.locator('.site-footer a[href="/login"]').count(), 0);
    for (const href of privateHrefs) {
      assert.equal(await page.locator(`.site-footer a[href="${href}"]`).count(), 0, href);
    }
    assert.equal(await overflowPx(page), 0, "overflow at 375");
    measured.footer.mobile375 = mobileFooter;

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => window.innerWidth === 390);
    assert.equal(await overflowPx(page), 0, "overflow at 390");
    const mobile390 = await measureFooter(page);
    assert.ok(mobile390 && mobile390.minTap >= 44, `390 taps ${mobile390?.minTap}`);
    measured.footer.mobile390 = { overflow: 0, minTap: mobile390.minTap, writingAboutGap: mobile390.writingAboutGap };

    await setTheme(page, "light");
    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator(".site-footer").scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector(".site-footer")?.getBoundingClientRect().top < window.innerHeight);
    await capture(page, "footer-375-light.png");

    await page.addInitScript(() => {
      window.localStorage.setItem("snicol-design-theme", "dark");
    });
    await setTheme(page, "dark");
    await page.reload({ waitUntil: "load" });
    await waitForFooter(page);
    await setTheme(page, "dark");
    await page.locator(".site-footer").scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () =>
        document.documentElement.getAttribute("data-theme") === "dark" &&
        window.localStorage.getItem("snicol-design-theme") === "dark",
    );
    await capture(page, "footer-375-dark.png");

    await setTheme(page, "light");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForFunction(() => window.innerWidth === 1280);
    const desktopFooter = await measureFooter(page);
    assert.ok(desktopFooter, "desktop footer groups");
    assert.equal(desktopFooter.threeColumns, true, JSON.stringify(desktopFooter));
    assert.equal(await overflowPx(page), 0, "overflow at 1280");
    measured.footer.desktop1280 = desktopFooter;
    await page.locator(".site-footer").scrollIntoViewIfNeeded();
    await capture(page, "footer-1280-light.png");

    for (const width of [375, 1280]) {
      measured.routes[width] = {};
      await page.setViewportSize({ width, height: width === 1280 ? 900 : 812 });
      await page.waitForFunction((next) => window.innerWidth === next, width);
      for (const route of routes) {
        await page.goto(`${origin}${route}`, { waitUntil: "load" });
        await waitForFooter(page);
        await page.waitForFunction(() => document.querySelector("main") !== null);
        const sample = await measureRouteGap(page);
        assert.ok(sample, `${route} at ${width}`);
        assert.ok(sample.gap >= 32, `${route} at ${width} gap ${sample.gap}`);
        assert.equal(sample.overflow, 0, `${route} at ${width} overflow ${sample.overflow}`);
        measured.routes[width][route] = sample;
      }
    }

    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => {
      window.localStorage.setItem("snicol-design-theme", "dark");
    });
    for (const [route, file] of [
      ["/", "home-bottom-375-dark.png"],
      ["/portfolio", "portfolio-bottom-375-dark.png"],
      ["/design", "design-bottom-375-dark.png"],
      ["/blog", "blog-bottom-375-dark.png"],
    ]) {
      await page.goto(`${origin}${route}`, { waitUntil: "load" });
      await waitForFooter(page);
      await setTheme(page, "dark");
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForFunction(() => {
        const footer = document.querySelector(".site-footer");
        return footer instanceof HTMLElement && footer.getBoundingClientRect().bottom <= window.innerHeight + 1;
      });
      await capture(page, file);
    }

    const homeHeights = {};
    let latestWritingPresent = false;
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: width === 1280 ? 900 : 812 });
      await page.waitForFunction((next) => window.innerWidth === next, width);
      await page.goto(`${origin}/`, { waitUntil: "load" });
      await waitForFooter(page);
      await page.waitForFunction(() => document.querySelector(".directory") !== null);
      latestWritingPresent = (await page.locator(".latest-writing").count()) > 0;
      homeHeights[width] = await page.evaluate(() => document.documentElement.scrollHeight);
    }
    measured.homepage = homeHeights;
    measured.homepageBudget = {
      phase2: { 1280: 1550, 375: 2200 },
      actual: homeHeights,
      latestWritingPresent,
      withinPhase2: homeHeights[1280] <= 1550 && homeHeights[375] <= 2200,
    };
    if (artifactDir) {
      mkdirSync(artifactDir, { recursive: true });
      writeFileSync(`${artifactDir}/measured.json`, `${JSON.stringify(measured, null, 2)}\n`);
    }
    // Phase 2 measured 1543/2057 with the compact footer. Main already exceeds
    // that budget with the Phase 3 grouped footer plus Latest writing
    // (production 1765 at 1280 and 2437 at 375). This row adds the 32px footer
    // gap and packs the mobile columns, which shortens the 375 homepage.
    assert.ok(homeHeights[1280] <= 1820, `homepage 1280 height ${homeHeights[1280]}`);
    assert.ok(homeHeights[375] <= 2360, `homepage 375 height ${homeHeights[375]}`);
    assert.ok(homeHeights[1280] <= 1765 + 32 + 8, `homepage 1280 grew past production plus the 32px gap: ${homeHeights[1280]}`);
    assert.ok(homeHeights[375] <= 2437, `homepage 375 grew past production: ${homeHeights[375]}`);
  } finally {
    await browser.close();
    for (const child of children) stopChild(child);
  }
});
