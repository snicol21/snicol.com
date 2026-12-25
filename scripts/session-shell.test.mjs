import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { chromium, webkit } from "playwright";
import { databaseUrlFromEnv, ensureOwnerPassword, issueOwnerSessionToken } from "./owner-session.mjs";

const root = new URL("..", import.meta.url).pathname;
const engines = [
  ["chromium", chromium],
  ["webkit", webkit],
];
const widths = [375, 1280];
const themes = ["light", "dark"];
const privateHrefs = ["/admin", "/notes", "/journal", "/cms"];
const publicFooterLabels = ["Blog", "Today I Learned", "Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose", "Home", "About", "Now", "Uses", "Resume"];

async function footerLabels(page) {
  return page.locator(".site-footer-links a").evaluateAll((nodes) =>
    nodes.map((node) => String(node.textContent ?? "").replace(/\s*↗\s*$/u, "").trim()),
  );
}

async function assertPublicFooter(page, label) {
  assert.deepEqual(await footerLabels(page), publicFooterLabels, label);
  assert.equal(await page.locator('.site-footer a[href="/login"]').count(), 0, `${label} Sign in`);
  for (const href of privateHrefs) {
    assert.equal(await page.locator(`.site-footer a[href="${href}"]`).count(), 0, `${label} ${href}`);
  }
}
const knownPassword = "throwaway-local-only";

function ensureAuthFiles() {
  const created = [];
  const home = `${root}/apps/home/.env.local`;
  const content = `${root}/apps/content/.env.local`;
  const secret = randomBytes(32).toString("hex");
  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_test";
  }
  if (!existsSync(home)) {
    writeFileSync(home, `SNICOL_AUTH_SECRET=${secret}\n`, { mode: 0o600 });
    created.push(home);
  }
  if (!existsSync(content)) {
    const db = process.env.DATABASE_URL;
    const lines = [
      db ? `DATABASE_URL=${db}` : null,
      db ? `DATABASE_URL_UNPOOLED=${db}` : null,
      `PAYLOAD_SECRET=${randomBytes(24).toString("hex")}`,
      `SNICOL_AUTH_SECRET=${readEnvFile(home, "SNICOL_AUTH_SECRET") ?? secret}`,
    ].filter((line) => line !== null);
    writeFileSync(content, `${lines.join("\n")}\n`, { mode: 0o600 });
    created.push(content);
  }
  const password = created.includes(home) ? knownPassword : (process.env.SESSION_SHELL_PASSWORD ?? knownPassword);
  return { created, password };
}

function readEnvFile(file, name) {
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, "utf8")
    .split("\n")
    .find((row) => row.startsWith(`${name}=`));
  if (!line) return undefined;
  const value = line.slice(name.length + 1).trim().replaceAll("\\$", "$");
  return value.length > 0 ? value : undefined;
}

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

function startNext(app, port, production) {
  const env = { ...process.env };
  const child = spawn("pnpm", ["exec", "next", production ? "start" : "dev", "-p", String(port)], {
    cwd: `${root}/apps/${app}`,
    detached: true,
    env,
    stdio: "ignore",
  });
  child.unref();
  return child;
}

function startProxy(homePort, contentPort, proxyPort) {
  const env = {
    ...process.env,
    HOME_PORT: String(homePort),
    CONTENT_PORT: String(contentPort),
    PROXY_PORT: String(proxyPort),
  };
  const child = spawn("node", ["scripts/proxy.mjs"], {
    cwd: root,
    detached: true,
    env,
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

async function ensureOrigin() {
  if (process.env.SESSION_SHELL_ORIGIN) {
    return {
      origin: process.env.SESSION_SHELL_ORIGIN.replace(/\/$/, ""),
      contentOrigin: process.env.SESSION_SHELL_CONTENT_ORIGIN?.replace(/\/$/, "") ?? null,
      password: process.env.SESSION_SHELL_PASSWORD ?? null,
      stop() {},
    };
  }
  const slot = 36000 + (process.pid % 1000);
  const homePort = slot;
  const contentPort = slot + 4;
  const proxyPort = slot + 2;
  const auth = ensureAuthFiles();
  const homeBuilt = existsSync(`${root}/apps/home/.next/BUILD_ID`);
  const contentBuilt = existsSync(`${root}/apps/content/.next/BUILD_ID`);
  const production = homeBuilt;
  process.env.CONTENT_ORIGIN = `http://127.0.0.1:${contentPort}`;
  process.env.SNICOL_CONTENT_PORT = String(contentPort);
  const home = startNext("home", homePort, production);
  const content = contentBuilt && production ? startNext("content", contentPort, true) : null;
  const proxy = content ? startProxy(homePort, contentPort, proxyPort) : null;
  await waitForHttp(`http://127.0.0.1:${homePort}/`);
  if (content) await waitForHttp(`http://127.0.0.1:${contentPort}/blog`);
  if (proxy) await waitForHttp(`http://127.0.0.1:${proxyPort}/`);
  const gateway = proxy ? `http://127.0.0.1:${proxyPort}` : `http://127.0.0.1:${homePort}`;
  return {
    origin: gateway,
    contentOrigin: content ? gateway : null,
    password: auth.password,
    stop() {
      stopChild(proxy);
      stopChild(home);
      stopChild(content);
      for (const file of auth.created) rmSync(file, { force: true });
    },
  };
}

function isSessionProbeNoise(text) {
  const value = text.toLowerCase();
  return value.includes("access control") && value.includes("/api/session");
}

function watchPage(page, errors) {
  page.on("pageerror", (error) => {
    // WebKit reports the fulfilled session probe as a page error. The menu still updates.
    if (isSessionProbeNoise(error.message)) return;
    errors.push(error.message);
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (isSessionProbeNoise(text)) return;
    errors.push(text);
  });
  page.on("requestfailed", (request) => {
    const url = request.url();
    if (url.includes("favicon") || url.includes("/api/session")) return;
    const reason = request.failure()?.errorText ?? "failed";
    if (reason === "net::ERR_ABORTED" || reason.toLowerCase().includes("access control")) return;
    errors.push(`${reason} ${url}`);
  });
  page.on("response", (response) => {
    if (response.status() < 400) return;
    if (response.url().includes("favicon")) return;
    errors.push(`${response.status()} ${response.url()}`);
  });
}

async function readShift(page) {
  return page.evaluate(() => window.__cls ?? 0);
}

async function armShift(page) {
  await page.evaluate(() => {
    window.__cls = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__cls += entry.value;
      }
    });
    observer.observe({ type: "layout-shift", buffered: false });
  });
}

test("the session shell fills in without layout shift", async () => {
  const servers = await ensureOrigin();
  const homeOrigin = servers.origin;
  const contentOrigin = servers.contentOrigin ?? null;
  const databaseUrl =
    databaseUrlFromEnv() ??
    readEnvFile(`${root}/apps/content/.env.local`, "DATABASE_URL") ??
    "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_test";
  let token = null;
  try {
    token = await issueOwnerSessionToken(databaseUrl);
  } catch {
    token = null;
  }
  const homeCache = (await fetch(homeOrigin, { redirect: "manual" })).headers.get("cache-control") ?? "";
  const production = !/no-store/.test(homeCache);
  const shellPages = contentOrigin
    ? [
        { path: "/", origin: homeOrigin, directory: true },
        { path: "/about", origin: homeOrigin, directory: false },
        { path: "/cli", origin: homeOrigin, directory: false },
        { path: "/now", origin: homeOrigin, directory: false },
        { path: "/resume", origin: homeOrigin, directory: false },
        { path: "/blog", origin: contentOrigin, directory: false },
        { path: "/blog/local-timing-cover", origin: contentOrigin, directory: false },
      ]
    : [
        { path: "/", origin: homeOrigin, directory: true },
        { path: "/about", origin: homeOrigin, directory: false },
        { path: "/now", origin: homeOrigin, directory: false },
      ];

  try {
    if (production) {
      for (const page of shellPages) {
        const response = await fetch(new URL(page.path, page.origin), { redirect: "manual" });
        const cache = response.headers.get("cache-control") ?? "";
        const html = await response.text();
        assert.equal(response.status, 200, `${page.path} ${response.status}`);
        assert.doesNotMatch(cache, /no-store/, `${page.path} ${cache}`);
        assert.doesNotMatch(cache, /\bprivate\b/, `${page.path} ${cache}`);
        assert.doesNotMatch(html, /href="\/admin"|href="\/notes"|href="\/journal"|href="\/cms"|Sign out/);
        assert.match(html, /Sign in/);
      }
      const login = await fetch(new URL("/login", homeOrigin), { redirect: "manual" });
      assert.equal(login.status, 200);
      assert.match(login.headers.get("cache-control") ?? "", /no-store/);
      const admin = await fetch(new URL("/admin", homeOrigin), { redirect: "manual" });
      assert.equal(admin.status, 307);
      assert.equal(admin.headers.get("location"), "/login?next=%2Fadmin");
      assert.match(admin.headers.get("cache-control") ?? "", /no-store/);
      const session = await fetch(new URL("/api/session", homeOrigin), { redirect: "manual" });
      assert.equal(session.status, 200);
      assert.equal(session.headers.get("cache-control"), "private, no-store");
      assert.match(session.headers.get("vary") ?? "", /\bcookie\b/i);
      assert.equal(await session.text(), '{"signedIn":false}');
      if (contentOrigin) {
        for (const path of ["/notes", "/journal", "/cms"]) {
          const response = await fetch(new URL(path, contentOrigin), { redirect: "manual" });
          assert.equal(response.status, 307, path);
          assert.equal(response.headers.get("location"), `/login?next=${encodeURIComponent(path)}`, path);
          assert.match(response.headers.get("cache-control") ?? "", /no-store/, path);
        }
      }
      if (token) {
        const authed = await fetch(new URL("/api/session", homeOrigin), {
          headers: { cookie: `snicol_session=${token}` },
          redirect: "manual",
        });
        assert.equal(authed.headers.get("cache-control"), "private, no-store");
        assert.match(authed.headers.get("vary") ?? "", /\bcookie\b/i);
        assert.equal(await authed.text(), '{"signedIn":true}');
      }
    }

    for (const [engineName, engine] of engines) {
      const browser = await engine.launch();
      try {
        for (const theme of themes) {
          for (const width of widths) {
            for (const target of shellPages.filter((page) => page.path === "/" || page.path === "/now" || page.path === "/blog")) {
              const errors = [];
              const context = await browser.newContext({
                colorScheme: theme,
                reducedMotion: "reduce",
                serviceWorkers: "block",
                viewport: { width, height: width === 1280 ? 900 : 800 },
              });
              await context.addInitScript((name) => {
                localStorage.setItem("snicol-design-theme", name);
                sessionStorage.setItem("snicol-wordmark-seen", "1");
              }, theme);
              const page = await context.newPage();
              watchPage(page, errors);
              const signedOut = await page.goto(new URL(target.path, target.origin).href, { waitUntil: "load" });
              assert.equal(signedOut?.status(), 200, `${engineName} ${theme} ${width} ${target.path}`);
              await page.evaluate(() => document.fonts.ready);
              await page.waitForFunction(() => {
                const labels = [...document.querySelectorAll(".site-footer-links a")].map((link) =>
                  String(link.textContent ?? "").replace(/\s*↗\s*$/u, "").trim(),
                );
                return labels.join("|") === "Blog|Today I Learned|Portfolio|Design|CLI|Kindoo|Family Story|Leisel Rose|Home|About|Now|Uses|Resume";
              });
              await assertPublicFooter(page, `${engineName} ${theme} ${width} ${target.path} signed out`);
              if (target.directory) {
                assert.equal(await page.locator('a.directory-link[href="/blog"]').count(), 1);
                assert.equal(await page.locator(".directory a[href='/login'], .directory a[href='/notes']").count(), 0);
                assert.equal(await page.locator(".site-shell-account-button").count(), 0);
              }
              const overflow = await page.evaluate(() => ({
                scroll: document.documentElement.scrollWidth,
                client: document.documentElement.clientWidth,
              }));
              assert.ok(overflow.scroll <= overflow.client + 1, `${engineName} ${theme} ${width} ${target.path} overflow`);
              const menuBox = await page.evaluate(() => {
                const button = document.querySelector(".site-shell-menu-button");
                if (!(button instanceof HTMLElement)) return null;
                const rect = button.getBoundingClientRect();
                const after = getComputedStyle(button, "::after");
                const grow = (value) => {
                  const parsed = Number.parseFloat(value);
                  return Number.isFinite(parsed) && parsed < 0 ? -parsed : 0;
                };
                return {
                  width: rect.width + grow(after.left) + grow(after.right),
                  height: rect.height + grow(after.top) + grow(after.bottom),
                };
              });
              assert.ok(menuBox && menuBox.width >= 44 && menuBox.height >= 44, `${engineName} menu hit ${menuBox?.width}x${menuBox?.height}`);
              if (width === 375) {
                const linkBox = await page.locator(".site-footer-links a").first().boundingBox();
                assert.ok(linkBox && linkBox.height >= 44, `${engineName} footer hit ${linkBox?.height}`);
              }
              assert.equal(await page.locator(".to-top").count(), 1, `${target.path} to-top`);
              assert.deepEqual(errors, [], `${engineName} ${theme} ${width} ${target.path} signed out ${errors.join(" | ")}`);

              let release = () => {};
              const held = new Promise((resolve) => {
                release = resolve;
              });
              await page.route("**/api/session", async (route) => {
                await held;
                await route.fulfill({
                  status: 200,
                  contentType: "application/json",
                  headers: { "cache-control": "private, no-store" },
                  body: '{"signedIn":true}',
                });
              });
              await page.goto(new URL(target.path, target.origin).href, { waitUntil: "load" });
              await page.evaluate(() => document.fonts.ready);
              await page.waitForFunction(() => {
                const labels = [...document.querySelectorAll(".site-footer-links a")].map((link) =>
                  String(link.textContent ?? "").replace(/\s*↗\s*$/u, "").trim(),
                );
                return labels.join("|") === "Blog|Today I Learned|Portfolio|Design|CLI|Kindoo|Family Story|Leisel Rose|Home|About|Now|Uses|Resume";
              });
              await assertPublicFooter(page, `${engineName} ${theme} ${width} ${target.path} before session`);
              const barBefore = await page.locator(".site-shell-bar").boundingBox();
              const footerBefore = await page.locator(".site-footer").boundingBox();
              await armShift(page);
              release();
              try {
                await page.waitForFunction(
                  () =>
                    document.querySelector('.site-shell-menu a[href="/admin"]') !== null &&
                    document.querySelector(".site-shell-account-button") !== null,
                  undefined,
                  { timeout: 8000 },
                );
              } catch (error) {
                const detail = await page.evaluate(() => ({
                  url: location.href,
                  menu: document.querySelector(".site-shell-menu")?.textContent?.slice(0, 180) ?? "",
                  footer: document.querySelector(".site-footer-links")?.textContent?.slice(0, 180) ?? "",
                }));
                throw new Error(`${engineName} ${theme} ${width} ${target.path} ${detail.url} menu=${detail.menu} footer=${detail.footer}`, {
                  cause: error,
                });
              }
              await assertPublicFooter(page, `${engineName} ${theme} ${width} ${target.path} signed in`);
              if (target.directory) {
                assert.equal(await page.locator(".directory a[href='/login'], .directory a[href='/notes'], .directory a[href='/admin']").count(), 0);
                assert.equal(await page.locator('a.directory-link[href="/blog"]').count(), 1);
              }
              await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
              const cls = await readShift(page);
              assert.ok(cls < 0.1, `${engineName} ${theme} ${width} ${target.path} CLS ${cls}`);
              const barAfter = await page.locator(".site-shell-bar").boundingBox();
              const footerAfter = await page.locator(".site-footer").boundingBox();
              assert.ok(barBefore && barAfter);
              assert.ok(footerBefore && footerAfter);
              assert.ok(Math.abs(barBefore.height - barAfter.height) < 0.5, `${engineName} bar height`);
              assert.ok(Math.abs(footerBefore.height - footerAfter.height) < 0.5, `${engineName} footer height`);
              await page.getByRole("button", { name: "Open menu" }).click();
              await page.waitForFunction(() => {
                const menu = document.querySelector(".site-shell-menu");
                return menu instanceof HTMLElement && !menu.hidden && menu.querySelector('a[href="/admin"]') !== null;
              });
              await page.locator("details.site-shell-menu-account > summary").click();
              await page.waitForFunction(() => document.querySelector("details.site-shell-menu-account")?.hasAttribute("open") === true);
              await assertPublicFooter(page, `${engineName} ${theme} ${width} ${target.path} after menu`);
              assert.equal(await page.getByRole("button", { name: "Sign out" }).count(), 1);
              const signedInOverflow = await page.evaluate(() => ({
                scroll: document.documentElement.scrollWidth,
                client: document.documentElement.clientWidth,
              }));
              assert.ok(signedInOverflow.scroll <= signedInOverflow.client + 1, `${engineName} signed-in overflow`);
              await page.evaluate(() => {
                document.querySelector(".site-shell-menu-button")?.setAttribute("data-ack", "true");
              });
              const line = await page.evaluate(() => {
                const style = getComputedStyle(document.documentElement, "::before");
                return { height: style.height, position: style.position, content: style.content };
              });
              assert.equal(line.height, "3px", `${engineName} progress line`);
              assert.equal(line.position, "fixed");
              assert.notEqual(line.content, "none");
              assert.deepEqual(errors, [], `${engineName} ${theme} ${width} ${target.path} signed in ${errors.join(" | ")}`);
              await context.close();
            }
          }
        }
      } finally {
        await browser.close();
      }
    }

    if (production && token && contentOrigin) {
      const browser = await chromium.launch();
      try {
        const context = await browser.newContext({
          reducedMotion: "reduce",
          serviceWorkers: "block",
          viewport: { width: 1280, height: 900 },
        });
        await context.addCookies([
          { name: "snicol_session", value: token, url: homeOrigin, httpOnly: true, sameSite: "Lax" },
          { name: "snicol_session", value: token, url: contentOrigin, httpOnly: true, sameSite: "Lax" },
        ]);
        await context.addInitScript(() => {
          sessionStorage.setItem("snicol-wordmark-seen", "1");
        });
        const page = await context.newPage();
        const errors = [];
        watchPage(page, errors);
        for (const target of [
          { path: "/", origin: homeOrigin },
          { path: "/blog/local-timing-cover", origin: contentOrigin },
        ]) {
          const response = await page.goto(new URL(target.path, target.origin).href, { waitUntil: "load" });
          const html = await response?.text();
          assert.doesNotMatch(html ?? "", /Sign out/);
          assert.doesNotMatch(html ?? "", /href="\/admin"/);
          await page.waitForFunction(() => document.querySelector('.site-shell-menu a[href="/admin"]') !== null);
          await assertPublicFooter(page, `cookie ${target.path}`);
        }
        assert.deepEqual(errors, [], errors.join(" | "));
      } finally {
        await browser.close();
      }
    }

    if (servers.password) {
      const browser = await chromium.launch();
      try {
        const context = await browser.newContext({
          reducedMotion: "reduce",
          serviceWorkers: "block",
          viewport: { width: 1280, height: 900 },
        });
        await context.addInitScript(() => {
          sessionStorage.setItem("snicol-wordmark-seen", "1");
        });
        const page = await context.newPage();
        const errors = [];
        watchPage(page, errors);
        await page.goto(new URL("/login", homeOrigin).href, { waitUntil: "load" });
        const navigations = await page.evaluate(() => performance.getEntriesByType("navigation").length);
        await ensureOwnerPassword(databaseUrl, servers.password);
        await page.getByLabel("Email").fill("spencer.nicol@gmail.com");
        await page.getByLabel("Password").fill(servers.password);
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        await page.waitForFunction(() => location.pathname === "/admin");
        await page.waitForFunction(() => {
          const menu = document.querySelector(".site-shell-menu");
          if (!(menu instanceof HTMLElement)) return false;
          const signOut = [...menu.querySelectorAll("button")].some((button) => button.textContent === "Sign out");
          return menu.querySelector('a[href="/admin"]') !== null && signOut;
        });
        await assertPublicFooter(page, "after sign-in");
        const navigationsAfter = await page.evaluate(() => performance.getEntriesByType("navigation").length);
        assert.equal(navigationsAfter, navigations, "sign-in reloaded the document");
        assert.deepEqual(errors, [], errors.join(" | "));
      } finally {
        await browser.close();
      }
    }
  } finally {
    servers.stop();
  }
});
