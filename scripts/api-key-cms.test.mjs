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

function databasePort() {
  const value = process.env.SNICOL_TEST_DB_PORT ?? "5432";
  if (!/^\d+$/.test(value)) throw new Error(`SNICOL_TEST_DB_PORT ${value} is not a port`);
  return value;
}

function ensureDatabase() {
  const result = spawnSync(
    "psql",
    [
      `postgresql://payload:payload_local_test@127.0.0.1:${databasePort()}/payload_test`,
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
    DATABASE_URL: `postgresql://payload:payload_local_test@127.0.0.1:${databasePort()}/${database}`,
    DATABASE_URL_UNPOOLED: `postgresql://payload:payload_local_test@127.0.0.1:${databasePort()}/${database}`,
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
        await page.goto(new URL("/cms/collections/api-keys/create", origin).href, { waitUntil: "domcontentloaded" });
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
          { waitUntil: "domcontentloaded" },
        );
        const key = page.locator("[data-snicol-api-key]");
        await key.waitFor();
        await page.locator("[data-sonner-toast]").waitFor();
        await assertShownKeyLayout(page);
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
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.getByRole("region", { name: "Permissions" }).waitFor();
        assert.equal(await page.getByText("Save to create the key. The key is shown once, after you save.").count(), 0);
        assert.equal(await page.locator("[data-snicol-api-key]").count(), 0);
        await page.goto(new URL("/cms/collections/api-keys", origin).href, { waitUntil: "domcontentloaded" });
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

const phoneWidths = [375, 390, 414, 430];

function overlaps(a, b) {
  if (!a || !b || a.width <= 0 || b.width <= 0) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function readShownKeyLayout(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const node = document.querySelector(selector);
      if (!(node instanceof Element)) return null;
      const box = node.getBoundingClientRect();
      return { top: box.top, right: box.right, bottom: box.bottom, left: box.left, width: box.width, height: box.height };
    };
    const probe = document.createElement("div");
    probe.style.position = "absolute";
    probe.style.width = "var(--snicol-space-4)";
    document.body.append(probe);
    const space4 = probe.getBoundingClientRect().width;
    probe.remove();
    return {
      space4,
      title: rect("header.snicol-page-header h1"),
      bar: rect(".site-shell-bar"),
      revoke: rect("button.snicol-cms-api-key-revoke"),
      revokeField: rect(".snicol-cms-api-key-revoke-field"),
      callout: rect(".snicol-cms-api-key-shown"),
      visibleCallout: rect(".snicol-cms-api-key-warning"),
      value: rect(".snicol-cms-api-key-value"),
      toast: rect("[data-sonner-toast]"),
    };
  });
}

function colorParts(color) {
  const match = color.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const [r, g, b, a] = match[1].split(",").map((part) => Number.parseFloat(part.trim()));
  return { r, g, b, a: a ?? 1 };
}

function channel(value) {
  const amount = value / 255;
  return amount <= 0.04045 ? amount / 12.92 : ((amount + 0.055) / 1.055) ** 2.4;
}

function luminance(color) {
  const parts = colorParts(color);
  if (!parts || parts.a === 0) return null;
  return 0.2126 * channel(parts.r) + 0.7152 * channel(parts.g) + 0.0722 * channel(parts.b);
}

function contrastRatio(foreground, background) {
  const left = luminance(foreground);
  const right = luminance(background);
  if (left === null || right === null) return null;
  const lighter = Math.max(left, right);
  const darker = Math.min(left, right);
  return (lighter + 0.05) / (darker + 0.05);
}

async function readPermissionReadability(page) {
  return page.evaluate(() => {
    const intro = document.querySelector(".snicol-cms-api-key-permissions > .snicol-cms-api-key-permission-note");
    const box = document.querySelector('input[aria-label="Journal Read"]');
    if (!(intro instanceof HTMLElement) || !(box instanceof HTMLInputElement) || !(intro.parentElement instanceof HTMLElement)) return null;
    const introStyle = getComputedStyle(intro);
    const probe = document.createElement("div");
    probe.style.position = "absolute";
    probe.style.fontFamily = introStyle.fontFamily;
    probe.style.fontSize = introStyle.fontSize;
    probe.style.fontWeight = introStyle.fontWeight;
    probe.style.width = "var(--snicol-measure)";
    document.body.append(probe);
    const measure = probe.getBoundingClientRect().width;
    probe.remove();
    const textNode = intro.firstChild;
    let lineChars = 0;
    if (textNode instanceof Text) {
      const range = document.createRange();
      range.setStart(textNode, 0);
      range.setEnd(textNode, Math.min(1, textNode.data.length));
      const firstTop = range.getClientRects()[0]?.top ?? 0;
      for (let index = 1; index <= textNode.data.length; index += 1) {
        range.setStart(textNode, 0);
        range.setEnd(textNode, index);
        const rects = range.getClientRects();
        const last = rects[rects.length - 1];
        if (!last || Math.abs(last.top - firstTop) > 1) break;
        lineChars = index;
      }
    }
    const style = getComputedStyle(box);
    return {
      theme: document.documentElement.getAttribute("data-theme"),
      appearance: style.appearance,
      border: style.borderTopColor,
      borderWidth: style.borderTopWidth,
      background: style.backgroundColor,
      introWidth: intro.getBoundingClientRect().width,
      parentWidth: intro.parentElement.getBoundingClientRect().width,
      measure,
      lineChars,
      textLength: intro.textContent?.length ?? 0,
    };
  });
}

async function assertPermissionReadability(page, width) {
  const measured = await readPermissionReadability(page);
  assert.ok(measured, `${width} permissions intro or journal checkbox is missing`);
  if (measured.theme === "dark") {
    const ratio = contrastRatio(measured.border, measured.background);
    assert.equal(measured.appearance, "none", `${width} dark checkbox appearance ${measured.appearance}`);
    assert.ok(ratio !== null && ratio >= 3, `${width} dark checkbox contrast ${ratio}`);
  } else {
    assert.equal(measured.appearance, "auto", `${width} light checkbox appearance ${measured.appearance}`);
    assert.equal(measured.borderWidth, "0px", `${width} light checkbox border width ${measured.borderWidth}`);
  }
  if (width >= 1280) {
    assert.ok(measured.parentWidth > measured.measure, `${width} column ${measured.parentWidth} is inside the measure ${measured.measure}`);
    assert.ok(Math.abs(measured.introWidth - measured.measure) <= 1, `${width} intro width ${measured.introWidth} vs measure ${measured.measure}`);
    assert.ok(measured.lineChars < measured.textLength, `${width} intro stays on one line (${measured.lineChars})`);
  } else {
    assert.ok(
      Math.abs(measured.introWidth - measured.parentWidth) <= 1,
      `${width} intro width ${measured.introWidth} vs column ${measured.parentWidth}`,
    );
  }
}

async function assertShownKeyLayout(page) {
  const wide = await readShownKeyLayout(page);
  assert.ok(wide.revokeField && wide.visibleCallout, "revoke field or callout is missing at 1280");
  const wideGap = wide.visibleCallout.top - wide.revokeField.bottom;
  assert.ok(Math.abs(wideGap - wide.space4) <= 1, `1280 revoke-to-callout gap ${wideGap} vs space-4 ${wide.space4}`);
  await page.locator("header.snicol-page-header h1").evaluate((node) => node.scrollIntoView({ block: "start" }));
  const wideTitle = await readShownKeyLayout(page);
  assert.ok(wideTitle.title && wideTitle.bar, "title or bar is missing at 1280");
  assert.ok(
    wideTitle.title.top >= wideTitle.bar.bottom - 0.5,
    `1280 scrolled title top ${wideTitle.title.top} is above the bar bottom ${wideTitle.bar.bottom}`,
  );
  await page.locator(".snicol-cms-api-key-value").evaluate((node) => node.scrollIntoView({ block: "end" }));
  const wideKey = await readShownKeyLayout(page);
  assert.ok(wideKey.toast && wideKey.value, "1280 toast or key box is missing");
  assert.equal(overlaps(wideKey.toast, wideKey.value), false, `1280 toast covers the key box ${JSON.stringify({ toast: wideKey.toast, value: wideKey.value })}`);
  await page.evaluate(() => window.scrollTo(0, 0));

  await assertPermissionReadability(page, 1280);

  await page.setViewportSize({ width: 375, height: 800 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await assertPermissionReadability(page, 375);
  const rested = await readShownKeyLayout(page);
  assert.ok(rested.title && rested.bar, "title or bar is missing at 375");
  assert.ok(
    rested.title.top >= rested.bar.bottom - 0.5,
    `375 title top ${rested.title.top} is above the bar bottom ${rested.bar.bottom}`,
  );
  await page.locator("header.snicol-page-header h1").evaluate((node) => node.scrollIntoView({ block: "start" }));
  const brought = await readShownKeyLayout(page);
  assert.ok(
    brought.title.top >= brought.bar.bottom - 0.5,
    `375 scrolled title top ${brought.title.top} is above the bar bottom ${brought.bar.bottom}`,
  );

  for (const width of phoneWidths) {
    await page.setViewportSize({ width, height: 800 });
    await page.locator(".snicol-cms-api-key-shown").evaluate((node) => node.scrollIntoView({ block: "end" }));
    const measured = await readShownKeyLayout(page);
    assert.ok(measured.toast && measured.toast.height > 0, `${width} success toast is missing`);
    assert.ok(measured.revokeField && measured.visibleCallout, `${width} revoke field or callout is missing`);
    assert.equal(overlaps(measured.toast, measured.revoke), false, `${width} toast covers Revoke`);
    assert.equal(overlaps(measured.toast, measured.callout), false, `${width} toast covers the key callout`);
    assert.equal(overlaps(measured.toast, measured.visibleCallout), false, `${width} toast covers the visible callout`);
    const gap = measured.visibleCallout.top - measured.revokeField.bottom;
    assert.ok(Math.abs(gap - measured.space4) <= 1, `${width} revoke-to-callout gap ${gap} vs space-4 ${measured.space4}`);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => window.scrollTo(0, 0));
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
