import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { chromium } from "playwright";
import { withContentDevServer } from "./content-dev-lock.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const database = "payload_api_key_ui";
const port = 3018;
const origin = `http://127.0.0.1:${port}`;
const payloadSecret = "api-key-ui-not-production";
const authSecret = randomBytes(32).toString("hex");

function signSession(secretHex, nowMs) {
  const exp = Math.floor(nowMs / 1000) + 60 * 60;
  const payload = Buffer.from(JSON.stringify({ v: 1, sub: "spencer", exp })).toString("base64url");
  const mac = createHmac("sha256", Buffer.from(secretHex, "hex")).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

function ensureDatabase() {
  const result = spawnSync(
    "psql",
    [
      "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_test",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      `CREATE DATABASE ${database}`,
    ],
    { encoding: "utf8" },
  );
  if (result.status === 0) return;
  if (`${result.stderr}${result.stdout}`.includes("already exists")) return;
  throw new Error("CREATE DATABASE failed");
}

async function waitForServer() {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(new URL("/blog", origin));
      if (response.status === 200) return;
    } catch {
      /* the server is still starting */
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 250));
  }
  throw new Error("content server did not start");
}

function waitForExit(child) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolveExit) => {
    const timer = setTimeout(() => child.kill("SIGKILL"), 10_000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolveExit();
    });
  });
}

test("the cms shows a new API key once", { timeout: 480_000 }, async () => {
  await withContentDevServer(showApiKeyOnce);
});

async function showApiKeyOnce() {
  ensureDatabase();
  const env = {
    ...process.env,
    DATABASE_URL: `postgresql://payload:payload_local_test@127.0.0.1:5432/${database}`,
    DATABASE_URL_UNPOOLED: `postgresql://payload:payload_local_test@127.0.0.1:5432/${database}`,
    PAYLOAD_SECRET: payloadSecret,
    SNICOL_AUTH_SECRET: authSecret,
    VERCEL_ENV: "development",
  };
  delete env.BLOB_READ_WRITE_TOKEN;
  delete env.REVALIDATE_SECRET;
  delete env.SNICOL_CONTENT_TOKEN;
  const migrated = spawnSync("pnpm", ["--filter", "content", "exec", "payload", "migrate"], {
    cwd: root,
    env,
    encoding: "utf8",
  });
  assert.equal(migrated.status, 0, "payload migrate failed");
  const server = spawn("pnpm", ["--filter", "content", "exec", "next", "dev", "-p", String(port)], {
    cwd: root,
    env,
    stdio: "ignore",
  });
  const shots = process.env.SNICOL_API_KEY_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });

  try {
    await waitForServer();
    const cookie = signSession(authSecret, Date.now());
    const browser = await chromium.launch();
    try {
      for (const theme of ["light", "dark"]) {
        const context = await browser.newContext({ colorScheme: theme });
        await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
        await context.addInitScript((choice) => {
          window.localStorage.setItem("snicol-design-theme", choice);
        }, theme);
        await context.addCookies([{ name: "snicol_session", value: cookie, url: origin, httpOnly: true, sameSite: "Lax" }]);
        const page = await context.newPage({ viewport: { width: 1280, height: 900 } });
        await page.goto(new URL("/cms/collections/api-keys/create", origin).href, { waitUntil: "networkidle" });
        await page.getByText("Save to create the key. The key is shown once, after you save.").waitFor();
        assert.equal(await page.getByText("Prefix", { exact: false }).count(), 0);
        await page.getByRole("region", { name: "Permissions" }).waitFor();
        await page.getByRole("checkbox", { name: "Blog Read" }).waitFor();
        assert.equal(await page.getByRole("checkbox", { name: "Blog Read" }).isChecked(), true);
        assert.equal(await page.getByRole("checkbox", { name: "Notes Update" }).isChecked(), true);
        assert.equal(await page.getByRole("checkbox", { name: "Journal Read" }).isChecked(), false);
        assert.equal(await page.getByRole("checkbox", { name: "Journal Update" }).isChecked(), false);
        await page.getByText("List and get journal entries. Needs the journal scope. Off for a new key.").waitFor();
        await page.getByText("Update journal entries. Needs the journal scope. Off for a new key.").waitFor();
        if (shots) {
          await maskKey(page);
          await page.screenshot({ fullPage: true, path: resolve(shots, `create-1280-${theme}.png`) });
          await page.setViewportSize({ width: 375, height: 800 });
          await page.screenshot({ fullPage: true, path: resolve(shots, `create-375-${theme}.png`) });
          await page.setViewportSize({ width: 1280, height: 900 });
        }
        await page.locator("#field-name").fill(`Review ${theme}`);
        await page.locator("#field-scopes").click();
        await page.getByRole("option", { name: "blog", exact: true }).click();
        await page.locator("#action-save").click();
        await page.waitForURL(
          (url) => {
            const id = url.pathname.match(/^\/cms\/collections\/api-keys\/([^/]+)\/?$/)?.[1];
            return id !== undefined && id !== "create";
          },
          { waitUntil: "networkidle" },
        );
        const key = page.locator("[data-snicol-api-key]");
        await key.waitFor();
        assert.equal(await page.getByRole("checkbox", { name: "Journal Read" }).isChecked(), false);
        assert.equal(await page.getByRole("checkbox", { name: "Blog Read" }).isChecked(), true);
        assert.equal(await page.getByText("Off for a new key.").count(), 0);
        const value = await key.innerText();
        assert.equal(value.startsWith("sk_live_"), true);
        assert.equal(value.length > "sk_live_".length, true);
        const copy = page.locator("button.snicol-cms-api-key-copy");
        await copy.waitFor();
        await copy.scrollIntoViewIfNeeded();
        const copyInfo = await copy.evaluate((node) => {
          const style = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          return { display: style.display, height: style.height, minHeight: style.minHeight, top: rect.top, rectHeight: rect.height };
        });
        const copyBox = await copy.boundingBox();
        assert.ok(copyBox, `copy button has no box ${JSON.stringify(copyInfo)}`);
        assert.ok(copyBox.height >= 44, `copy button height ${copyBox.height}`);
        await page.evaluate(() => {
          Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText: async () => undefined },
          });
        });
        await copy.click();
        await page.getByRole("button", { name: "Copied" }).waitFor();
        const id = new URL(page.url()).pathname.split("/").at(-1);
        const stored = await page.evaluate((keyId) => window.sessionStorage.getItem(`snicol-api-key:${keyId}`), id);
        assert.equal(stored, null);
        await page.setViewportSize({ width: 375, height: 800 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(overflow <= 1, `shown page scrolls sideways by ${overflow}`);
        const revoke = page.getByRole("button", { name: "Revoke" });
        const revokeBox = await revoke.boundingBox();
        assert.ok(revokeBox && revokeBox.height >= 44);
        await dismissToast(page);
        if (shots) {
          await page.locator(".snicol-cms-api-key-permissions").scrollIntoViewIfNeeded();
          await maskKey(page);
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.setViewportSize({ width: 1280, height: 900 });
          await page.screenshot({ fullPage: true, path: resolve(shots, `edit-1280-${theme}.png`) });
          const wide = await measurePermissions(page);
          await page.setViewportSize({ width: 375, height: 800 });
          await page.locator(".snicol-cms-api-key-permissions").scrollIntoViewIfNeeded();
          await maskKey(page);
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ fullPage: true, path: resolve(shots, `edit-375-${theme}.png`) });
          const narrow = await measurePermissions(page);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          assert.ok(overflow <= 1, `${theme} edit page scrolls sideways by ${overflow}`);
          await writeFile(
            resolve(shots, `measured-${theme}.json`),
            `${JSON.stringify({ theme, viewports: { 1280: wide, 375: narrow } }, null, 2)}\n`,
          );
          await page.setViewportSize({ width: 1280, height: 900 });
        }
        if (shots) {
          await page.setViewportSize({ width: 375, height: 800 });
          await maskKey(page);
          await page.screenshot({ fullPage: true, path: resolve(shots, `shown-375-${theme}.png`) });
          await page.setViewportSize({ width: 1280, height: 900 });
          await maskKey(page);
          await page.screenshot({ fullPage: true, path: resolve(shots, `shown-1280-${theme}.png`) });
        }
        await page.getByRole("button", { name: "Revoke" }).click();
        await page.getByRole("button", { name: "Revoked" }).waitFor();
        if (shots) {
          await maskKey(page);
          await page.screenshot({ fullPage: true, path: resolve(shots, `revoke-1280-${theme}.png`) });
          await page.setViewportSize({ width: 375, height: 800 });
          await maskKey(page);
          await page.screenshot({ fullPage: true, path: resolve(shots, `revoke-375-${theme}.png`) });
        }
        await page.reload({ waitUntil: "networkidle" });
        await page.getByText("Save to create the key. The key is shown once, after you save.").waitFor();
        assert.equal(await page.locator("[data-snicol-api-key]").count(), 0);
        await page.goto(new URL("/cms/collections/api-keys", origin).href, { waitUntil: "networkidle" });
        await page.getByText("Active", { exact: true }).first().waitFor();
        assert.equal(await page.getByText("false", { exact: true }).count(), 0);
        await context.close();
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill("SIGTERM");
    await waitForExit(server);
  }
}

async function measurePermissions(page) {
  return page.evaluate(() => {
    const box = (selector) => {
      const node = document.querySelector(selector);
      if (!(node instanceof HTMLElement)) return null;
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return {
        borderTopWidth: style.borderTopWidth,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        gap: style.gap,
        lineHeight: style.lineHeight,
        marginBottom: style.marginBottom,
        marginTop: style.marginTop,
        paddingTop: style.paddingTop,
        width: Math.round(rect.width),
      };
    };
    const gap = (from, to) => {
      if (!(from instanceof HTMLElement) || !(to instanceof HTMLElement)) return null;
      return Math.round(to.getBoundingClientRect().top - from.getBoundingClientRect().bottom);
    };
    const heading = document.querySelector("h2.snicol-cms-api-key-label");
    const intro = document.querySelector(".snicol-cms-api-key-permissions .snicol-cms-api-key-permission-note");
    const section = document.querySelector(".snicol-cms-api-key-permissions");
    const label = document.querySelector(".snicol-cms-api-key-permission-control span");
    const note = document.querySelector(".snicol-cms-api-key-permission-label .snicol-cms-api-key-permission-note");
    const nextLabel = document.querySelectorAll(".snicol-cms-api-key-permission-control span")[1] ?? null;
    const divider = section instanceof HTMLElement ? section.getBoundingClientRect().top : null;
    const headingTop = heading instanceof HTMLElement ? heading.getBoundingClientRect().top : null;
    return {
      collectionDivider: box("h3.snicol-cms-api-key-permission-collection:not(.snicol-cms-api-key-permission-collection--first)"),
      dividerToHeading: divider === null || headingTop === null ? null : Math.round(headingTop - divider),
      heading: box("h2.snicol-cms-api-key-label"),
      headingToIntro: gap(heading, intro),
      labelToNote: gap(label, note),
      noteToNextLabel: gap(note, nextLabel),
      permission: box(".snicol-cms-api-key-permission"),
      section: box(".snicol-cms-api-key-permissions"),
      toggleLabel: box(".snicol-cms-api-key-permission-label"),
    };
  });
}

async function dismissToast(page) {
  const close = page.locator("[class*='toast'] button");
  if (await close.count()) await close.first().click();
}

async function maskKey(page) {
  await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      if (node.textContent?.includes("sk_live_")) node.textContent = node.textContent.replace(/sk_live_\S*/g, "sk_live_xxxxxxxx");
      node = walker.nextNode();
    }
    document.querySelectorAll("nextjs-portal").forEach((node) => node.remove());
    for (const input of document.querySelectorAll("input, textarea")) {
      if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
        if (input.value.includes("sk_live_")) input.value = "sk_live_xxxxxxxx";
      }
    }
  });
}
