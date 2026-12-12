import assert from "node:assert/strict";
import { createHmac, randomBytes, scryptSync } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { chromium } from "playwright";
import { withContentDevServer } from "./content-dev-lock.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function databasePort() {
  const port = process.env.SNICOL_TEST_DB_PORT ?? "5432";
  if (!/^\d+$/.test(port)) throw new Error(`SNICOL_TEST_DB_PORT ${port} is not a port`);
  return port;
}

function ephemeralFloor() {
  try {
    const start = Number(readFileSync("/proc/sys/net/ipv4/ip_local_port_range", "utf8").trim().split(/\s+/)[0]);
    if (Number.isInteger(start) && start > 1024) return start;
  } catch {
    /* the range file is Linux-only */
  }
  return 32768;
}

function holdPort(port) {
  return new Promise((resolveHold, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen({ port, host: "127.0.0.1", exclusive: true }, () => resolveHold(server));
  });
}

function closeServer(server) {
  return new Promise((resolveClose, reject) => {
    server.close((error) => (error ? reject(error) : resolveClose()));
  });
}

async function reservePorts(count) {
  const ceiling = ephemeralFloor() - count;
  for (let base = 20000; base <= ceiling; base += 1) {
    const servers = [];
    try {
      for (let offset = 0; offset < count; offset += 1) servers.push(await holdPort(base + offset));
      const ports = servers.map((server) => {
        const address = server.address();
        if (!address || typeof address === "string") throw new Error("reserved port has no number");
        return address.port;
      });
      await Promise.all(servers.map(closeServer));
      return ports;
    } catch {
      await Promise.all(servers.map((server) => closeServer(server).catch(() => undefined)));
    }
  }
  throw new Error("no free port block below the ephemeral range");
}

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  return Object.fromEntries(
    readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => line.includes("="))
      .map((line) => {
        const index = line.indexOf("=");
        return [line.slice(0, index), line.slice(index + 1)];
      }),
  );
}

function ensurePostgres() {
  if (process.env.DATABASE_URL) return;
  const port = databasePort();
  const admin = `postgresql://payload:payload_local_test@127.0.0.1:${port}/payload_test`;
  const probe = spawnSync("psql", [admin, "-tAc", "SELECT 1"], { encoding: "utf8" });
  if (probe.status !== 0) {
    throw new Error(
      `DATABASE_URL is unset and Postgres on 127.0.0.1:${port} is not accepting connections. Set DATABASE_URL to a local database. This test does not start Postgres.`,
    );
  }
  const listed = spawnSync(
    "psql",
    [admin, "-tAc", "SELECT 1 FROM pg_database WHERE datname = 'snicol_headers'"],
    { encoding: "utf8" },
  );
  if (!listed.stdout?.includes("1")) {
    assert.equal(spawnSync("psql", [admin, "-c", "CREATE DATABASE snicol_headers"], { encoding: "utf8" }).status, 0, "createdb failed");
  }
  process.env.DATABASE_URL = `postgresql://payload:payload_local_test@127.0.0.1:${port}/snicol_headers`;
  process.env.DATABASE_URL_UNPOOLED = process.env.DATABASE_URL;
}

function passwordHashOk(value) {
  if (!value || value.includes("\\")) return false;
  const parts = value.split("$");
  if (parts.length !== 7 || parts[0] !== "snicol-scrypt-v1") return false;
  return Buffer.from(parts[5] ?? "", "base64url").length === 16 && Buffer.from(parts[6] ?? "", "base64url").length === 32;
}

function ensureEnv() {
  const contentEnv = resolve(root, "apps/content/.env.local");
  const existing = readEnvFile(contentEnv);
  if (!process.env.DATABASE_URL) process.env.DATABASE_URL = existing.DATABASE_URL;
  if (!process.env.PAYLOAD_SECRET) process.env.PAYLOAD_SECRET = existing.PAYLOAD_SECRET ?? randomBytes(24).toString("hex");
  if (!process.env.SNICOL_AUTH_SECRET) {
    process.env.SNICOL_AUTH_SECRET = existing.SNICOL_AUTH_SECRET ?? randomBytes(32).toString("hex");
  }
  if (!passwordHashOk(process.env.SNICOL_AUTH_PASSWORD_HASH)) {
    const salt = Buffer.from("snicol-drawer-ok");
    const digest = scryptSync("throwaway-local-only", salt, 32, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    process.env.SNICOL_AUTH_PASSWORD_HASH = [
      "snicol-scrypt-v1",
      16384,
      8,
      1,
      32,
      salt.toString("base64url"),
      digest.toString("base64url"),
    ].join("$");
  }
  if (!existsSync(contentEnv)) {
    writeFileSync(
      contentEnv,
      [
        `DATABASE_URL=${process.env.DATABASE_URL}`,
        `DATABASE_URL_UNPOOLED=${process.env.DATABASE_URL}`,
        `PAYLOAD_SECRET=${process.env.PAYLOAD_SECRET}`,
        `SNICOL_AUTH_SECRET=${process.env.SNICOL_AUTH_SECRET}`,
        `SNICOL_AUTH_PASSWORD_HASH=${process.env.SNICOL_AUTH_PASSWORD_HASH.replaceAll("$", "\\$")}`,
        "",
      ].join("\n"),
    );
  }
  const homeEnv = resolve(root, "apps/home/.env.local");
  if (!existsSync(homeEnv)) {
    writeFileSync(
      homeEnv,
      `SNICOL_AUTH_SECRET=${process.env.SNICOL_AUTH_SECRET}\nSNICOL_AUTH_PASSWORD_HASH=${process.env.SNICOL_AUTH_PASSWORD_HASH.replaceAll("$", "\\$")}\n`,
    );
  }
}

function signSession(secretHex, nowMs) {
  const exp = Math.floor(nowMs / 1000) + 7 * 24 * 60 * 60;
  const payload = Buffer.from(JSON.stringify({ v: 1, sub: "spencer", exp })).toString("base64url");
  const mac = createHmac("sha256", Buffer.from(secretHex, "hex")).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

async function expectRowSelectNames(scope) {
  const rows = scope.locator("tbody tr");
  await rows.first().waitFor();
  const count = await rows.count();
  assert.ok(count > 0, "list has no rows");
  let named = 0;
  for (let index = 0; index < count; index += 1) {
    const row = rows.nth(index);
    const input = row.locator(".cell-_select input");
    if ((await input.count()) === 0) continue;
    const title = (await row.locator("a").first().innerText()).replace(/\s+/g, " ").trim();
    assert.ok(title.length > 0, "row has no title link");
    const expected = `Select ${title}`;
    await scope.page().waitForFunction(
      ([node, label]) => node instanceof HTMLInputElement && node.getAttribute("aria-label") === label,
      [await input.elementHandle(), expected],
      { timeout: 5000 },
    );
    assert.equal(await input.getAttribute("aria-label"), expected, `row checkbox name for ${title}`);
    named += 1;
  }
  assert.ok(named > 0, "list has no row checkboxes");
}

async function originUp(origin) {
  try {
    const response = await fetch(new URL("/blog", origin), { redirect: "manual" });
    return response.status === 200;
  } catch {
    return false;
  }
}

test("upload drawers omit the page header and a chosen file fills Cover", async () => {
  await withContentDevServer(checkDrawers);
});

function cleanupRun(runId) {
  if (!runId) return;
  spawnSync("node", [".agents/skills/verify-snicol-com/helpers/lifecycle.mjs", "cleanup"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, SNICOL_VERIFY_RUN_ID: runId },
  });
}

async function checkDrawers() {
  const preferred = process.env.DRAWER_ORIGIN ?? "http://127.0.0.1:43102";
  let origin = preferred;
  let runId = "";
  let onExit = () => {};
  if (!(await originUp(origin))) {
    ensurePostgres();
    ensureEnv();
    // Next expands $ inside an env value that is already set, which breaks the scrypt hash.
    // The file stores the hash with escaped dollars. Leave the variable unset so Next reads the file.
    delete process.env.SNICOL_AUTH_PASSWORD_HASH;
    // 43100-43104 sit in the kernel ephemeral range, so an outbound socket can own one and next exits EADDRINUSE.
    const [home, portfolio, proxy, design, content] = await reservePorts(5);
    runId = `drawers-${process.pid}`;
    onExit = () => cleanupRun(runId);
    process.once("exit", onExit);
    const launch = spawnSync("node", [".agents/skills/verify-snicol-com/helpers/lifecycle.mjs", "launch"], {
      cwd: root,
      stdio: "inherit",
      env: {
        ...process.env,
        SNICOL_VERIFY_RUN_ID: runId,
        SNICOL_HOME_PORT: String(home),
        SNICOL_PORTFOLIO_PORT: String(portfolio),
        SNICOL_PROXY_PORT: String(proxy),
        SNICOL_DESIGN_PORT: String(design),
        SNICOL_CONTENT_PORT: String(content),
      },
    });
    if (launch.status !== 0) cleanupRun(runId);
    assert.equal(launch.status, 0, "drawer test could not launch the local proxy");
    process.env.SNICOL_VERIFY_RUN_ID = runId;
    origin = `http://127.0.0.1:${proxy}`;
  }
  const env = {
    ...readEnvFile(resolve(root, "apps/content/.env.local")),
    ...process.env,
  };
  const token = signSession(env.SNICOL_AUTH_SECRET, Date.now());
  const cookie = `snicol_session=${token}`;
  let mediaId;

  try {
    const posts = await fetch(new URL("/cms/api/posts?limit=1", origin), { headers: { cookie } });
    assert.equal(posts.status, 200, `posts returned ${posts.status}`);
    const postId = (await posts.json()).docs[0]?.id;
    assert.ok(postId, "no post to edit");

    const form = new FormData();
    form.append("file", new Blob([png], { type: "image/png" }), "drawer-proof.png");
    form.append("_payload", JSON.stringify({ alt: "Drawer proof" }));
    const uploaded = await fetch(new URL("/cms/api/media", origin), { method: "POST", headers: { cookie }, body: form });
    const uploadedBody = await uploaded.text();
    assert.equal(uploaded.status, 201, `media upload returned ${uploaded.status}: ${uploadedBody.slice(0, 300)}`);
    const created = JSON.parse(uploadedBody);
    mediaId = created.doc?.id ?? created.id;
    assert.ok(mediaId, "media upload did not return an id");
    const filename = "drawer-proof.png";

    const browser = await chromium.launch();
    try {
      const context = await browser.newContext();
      await context.addCookies([{ name: "snicol_session", value: token, url: origin, httpOnly: true, sameSite: "Lax" }]);
      const page = await context.newPage({ viewport: { width: 1280, height: 900 } });
      await page.goto(new URL("/cms/collections/posts", origin).href, { waitUntil: "networkidle" });
      await expectRowSelectNames(page.locator(".collection-list--posts"));
      await page.setViewportSize({ width: 375, height: 700 });
      await page.locator(".collection-list--posts tbody tr").first().locator("input[type=checkbox]").click();
      await page.locator(".collection-list--posts .list-selection").waitFor();
      const pinned = await page.evaluate(() => {
        const bar = document.querySelector(".collection-list--posts .collection-list__list-selection");
        const list = document.querySelector(".collection-list--posts");
        const copy = document.querySelector(".site-footer-copy");
        const pager = document.querySelector(".collection-list--posts .paginator");
        const rect = (node) => (node instanceof HTMLElement ? node.getBoundingClientRect() : null);
        const hits = (a, b) =>
          Boolean(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, Math.max(0, max / 2));
        const barBox = rect(bar);
        const listBox = rect(list);
        const copyBox = rect(copy);
        const pagerBox = rect(pager);
        const text = bar?.querySelector(".list-selection span");
        const textBox = rect(text);
        const style = bar instanceof HTMLElement ? getComputedStyle(bar) : null;
        return {
          position: style?.position ?? "missing",
          background: style?.backgroundColor ?? "missing",
          insetLeft: barBox && listBox ? Math.round(barBox.left - listBox.left) : null,
          insetRight: barBox && listBox ? Math.round(listBox.right - barBox.right) : null,
          textInset: textBox && listBox ? Math.round(textBox.left - listBox.left) : null,
          barLeft: barBox ? Math.round(barBox.left) : null,
          barRight: barBox ? Math.round(barBox.right) : null,
          copy: copyBox ? `${Math.round(copyBox.width)}x${Math.round(copyBox.height)}` : null,
          overlapsCopy: hits(barBox, copyBox),
          overlapsPager: hits(barBox, pagerBox),
          listPad: list instanceof HTMLElement ? getComputedStyle(list).paddingBottom : "missing",
        };
      });
      assert.equal(pinned.position, "sticky", `posts bar ${pinned.position}`);
      assert.notEqual(pinned.background, "rgba(0, 0, 0, 0)", `posts bar background ${pinned.background}`);
      assert.equal(pinned.listPad, "0px", `posts list padding ${pinned.listPad}`);
      assert.equal(pinned.overlapsCopy, false, `posts bar covers the footer ${JSON.stringify(pinned)}`);
      assert.equal(pinned.overlapsPager, false, `posts bar covers the pager ${JSON.stringify(pinned)}`);
      assert.equal(pinned.insetLeft, 0, `posts bar left ${pinned.barLeft} inset ${pinned.insetLeft}`);
      assert.equal(pinned.insetRight, 0, `posts bar right ${pinned.barRight} inset ${pinned.insetRight}`);
      assert.equal(pinned.textInset, 32, `posts bar text inset ${pinned.textInset}`);
      console.log(
        `posts selection bar ${pinned.barLeft}-${pinned.barRight} text inset ${pinned.textInset} footer ${pinned.copy} overlap copy=${pinned.overlapsCopy} pager=${pinned.overlapsPager}`,
      );
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(new URL(`/cms/collections/posts/${postId}`, origin).href, { waitUntil: "networkidle" });
      const pageHeaders = await page.locator("[data-snicol-page-header]").count();
      assert.equal(pageHeaders, 1, `edit page headers ${pageHeaders}`);
      const editHeader = await page.evaluate(() => {
        const header = document.querySelector("[data-snicol-page-header]");
        const label = header?.querySelector(".section-label, .snicol-page-header__crumbs");
        const title = header?.querySelector("h1");
        return {
          labelY: label instanceof HTMLElement ? label.getBoundingClientRect().y : null,
          titleY: title instanceof HTMLElement ? title.getBoundingClientRect().y : null,
        };
      });
      assert.ok(Math.abs(editHeader.labelY - 236) <= 2, `label y ${editHeader.labelY}`);
      assert.ok(Math.abs(editHeader.titleY - 334) <= 2, `title y ${editHeader.titleY}`);
      console.log(`posts edit label y=${editHeader.labelY.toFixed(1)} title y=${editHeader.titleY.toFixed(1)}`);

      const cover = page.locator(".field-type.upload").filter({ hasText: "Cover" });
      const remove = cover.locator("[class~='upload__remove'], [class~='relationship-content__remove']");
      if (await remove.count()) await remove.first().click();
      await cover.getByRole("button", { name: "Create New" }).click();
      const createDialog = page.locator("dialog[open]");
      await createDialog.waitFor();
      assert.equal(await createDialog.locator("[data-snicol-page-header]").count(), 0, "create drawer has a page header");
      await page.keyboard.press("Escape");
      await createDialog.waitFor({ state: "hidden" });

      await cover.getByRole("button", { name: "Choose from existing" }).click();
      const listDialog = page.locator("dialog[open]");
      await listDialog.waitFor();
      assert.equal(await listDialog.locator("[data-snicol-page-header]").count(), 0, "list drawer has a page header");
      const title = listDialog.getByRole("heading", { name: "Media" });
      await title.waitFor();
      const close = listDialog.locator("[class~='list-drawer__header-close']");
      const closeBox = await close.boundingBox();
      assert.ok(closeBox && closeBox.width >= 44 && closeBox.height >= 44, `close box ${JSON.stringify(closeBox)}`);
      const search = listDialog.locator(".search-filter__input");
      const titleBox = await title.boundingBox();
      const headerBottom = titleBox.y + titleBox.height;
      const searchBox = await search.boundingBox();
      assert.ok(searchBox && searchBox.y >= headerBottom - 1, `search y ${searchBox?.y} vs header ${headerBottom}`);
      const drawerFit = await page.evaluate(() => {
        const content = document.querySelector(".drawer__content-children");
        const search = document.querySelector(".drawer__content .search-bar");
        const filters = [...document.querySelectorAll(".drawer__content button")].find((node) =>
          node.textContent?.includes("Filters"),
        );
        const table = document.querySelector(".drawer__content .table");
        const edge = content instanceof HTMLElement ? content.getBoundingClientRect() : null;
        const right = (node) => (node instanceof HTMLElement ? node.getBoundingClientRect().right : null);
        return {
          padLeft: content instanceof HTMLElement ? Number.parseFloat(getComputedStyle(content).paddingLeft) : 0,
          searchRight: right(search),
          filtersRight: right(filters ?? null),
          edgeLeft: edge?.left ?? null,
          edgeRight: edge?.right ?? null,
          tableScroll: table instanceof HTMLElement ? table.scrollWidth - table.clientWidth : null,
        };
      });
      assert.ok(drawerFit.padLeft >= 16, `drawer padding ${drawerFit.padLeft}`);
      assert.ok(
        drawerFit.searchRight !== null && drawerFit.edgeRight !== null && drawerFit.searchRight <= drawerFit.edgeRight + 1,
        `search clips ${drawerFit.searchRight} past ${drawerFit.edgeRight}`,
      );
      console.log(
        `list drawer title=Media close=${Math.round(closeBox.width)}x${Math.round(closeBox.height)} search y=${searchBox.y.toFixed(1)} pad=${drawerFit.padLeft}`,
      );
      await page.setViewportSize({ width: 500, height: 900 });
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "dark";
      });
      const narrowDrawer = await page.evaluate(() => {
        const content = document.querySelector(".drawer__content");
        const search = document.querySelector(".drawer__content .search-bar");
        const filters = [...document.querySelectorAll(".drawer__content button")].find((node) =>
          node.textContent?.includes("Filters"),
        );
        const table = document.querySelector(".drawer__content .table");
        const edge = content instanceof HTMLElement ? content.getBoundingClientRect().right : null;
        const right = (node) => (node instanceof HTMLElement ? node.getBoundingClientRect().right : null);
        return {
          edge,
          search: right(search),
          filters: right(filters ?? null),
          tableScroll: table instanceof HTMLElement ? table.scrollWidth - table.clientWidth : null,
        };
      });
      assert.ok(narrowDrawer.search !== null && narrowDrawer.edge !== null && narrowDrawer.search <= narrowDrawer.edge + 1, `search clips at 500 ${JSON.stringify(narrowDrawer)}`);
      assert.ok(narrowDrawer.filters !== null && narrowDrawer.edge !== null && narrowDrawer.filters <= narrowDrawer.edge + 1, `filters clip at 500 ${JSON.stringify(narrowDrawer)}`);
      assert.ok((narrowDrawer.tableScroll ?? 1) <= 1, `drawer table scrolls ${narrowDrawer.tableScroll}`);
      await page.locator(".drawer__content .collection-list__list-selection").waitFor({ state: "attached" });
      const emptyBar = await page.evaluate(() => {
        const bar = document.querySelector(".drawer__content .collection-list__list-selection");
        const pad = document.querySelector(".drawer__content-children");
        const rect = bar instanceof HTMLElement ? bar.getBoundingClientRect() : null;
        const padRect = pad instanceof HTMLElement ? pad.getBoundingClientRect() : null;
        const padRight = pad instanceof HTMLElement ? Number.parseFloat(getComputedStyle(pad).paddingRight) : 0;
        return {
          position: bar instanceof HTMLElement ? getComputedStyle(bar).position : "missing",
          background: bar instanceof HTMLElement ? getComputedStyle(bar).backgroundColor : "missing",
          width: rect ? Math.round(rect.width) : null,
          height: rect ? Math.round(rect.height) : null,
          y: rect ? Math.round(rect.y) : null,
          right: rect?.right ?? null,
          contentRight: padRect ? padRect.right - padRight : null,
          selected: bar instanceof HTMLElement ? bar.querySelector(".list-selection") !== null : false,
        };
      });
      assert.equal(emptyBar.selected, false, "media drawer has a selection");
      assert.equal(emptyBar.position, "static", `drawer empty bar ${emptyBar.position}`);
      assert.equal(emptyBar.background, "rgba(0, 0, 0, 0)", `drawer empty bar painted ${emptyBar.background}`);
      assert.ok((emptyBar.height ?? 99) < 8, `drawer empty bar ${emptyBar.width}x${emptyBar.height} at y ${emptyBar.y}`);
      assert.ok(
        emptyBar.right !== null && emptyBar.contentRight !== null && emptyBar.right <= emptyBar.contentRight + 1,
        `drawer empty bar right ${emptyBar.right} past ${emptyBar.contentRight}`,
      );
      console.log(
        `media drawer empty bar ${emptyBar.width}x${emptyBar.height} at y ${emptyBar.y} right ${emptyBar.right} content ${emptyBar.contentRight}`,
      );
      await page.setViewportSize({ width: 375, height: 800 });
      const emptyBarNarrow = await page.evaluate(() => {
        const bar = document.querySelector(".drawer__content .collection-list__list-selection");
        const rect = bar instanceof HTMLElement ? bar.getBoundingClientRect() : null;
        return {
          position: bar instanceof HTMLElement ? getComputedStyle(bar).position : "missing",
          height: rect ? Math.round(rect.height) : null,
          width: rect ? Math.round(rect.width) : null,
        };
      });
      assert.equal(emptyBarNarrow.position, "static", `375 drawer empty bar ${emptyBarNarrow.position}`);
      assert.ok((emptyBarNarrow.height ?? 99) < 8, `375 drawer empty bar ${emptyBarNarrow.width}x${emptyBarNarrow.height}`);
      console.log(`media drawer 375 empty bar ${emptyBarNarrow.width}x${emptyBarNarrow.height}`);
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "light";
      });
      await close.click();
      await listDialog.waitFor({ state: "hidden" });

      await cover.getByRole("button", { name: "Choose from existing" }).click();
      await listDialog.waitFor();
      await listDialog.getByText("Create New", { exact: true }).waitFor();
      await listDialog.getByRole("button", { name: "Add new Media" }).click();
      const nestedCreate = page.locator(".doc-drawer");
      await nestedCreate.waitFor();
      assert.equal(await nestedCreate.locator("[data-snicol-page-header]").count(), 0, "in-drawer create has a page header");
      assert.match(page.url(), new RegExp(`/cms/collections/posts/${postId}`), page.url());
      await page.keyboard.press("Escape");
      if (await listDialog.isVisible()) await page.keyboard.press("Escape");
      await listDialog.waitFor({ state: "hidden" });

      await cover.getByRole("button", { name: "Choose from existing" }).click();
      await listDialog.waitFor();
      const fileRow = listDialog.getByRole("row", { name: new RegExp(filename) });
      await fileRow.getByRole("button", { name: filename }).or(fileRow.getByRole("link", { name: filename })).click();
      await listDialog.waitFor({ state: "hidden" });
      assert.match(page.url(), new RegExp(`/cms/collections/posts/${postId}`), page.url());
      await cover.getByText(filename).waitFor();
      assert.equal(await page.locator("[data-snicol-page-header]").count(), 1, "edit page lost its single header");
      console.log(`cover selected ${filename}`);

      for (const width of [1280, 375]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(new URL("/cms", origin).href, { waitUntil: "networkidle" });
        const columns = await page.evaluate(() => {
          const titleBox = document.querySelector("[data-snicol-page-header] h1")?.getBoundingClientRect();
          const collections = document.querySelector("[class~='collections']")?.getBoundingClientRect();
          return {
            title: titleBox ? Math.round(titleBox.x) : null,
            collections: collections ? Math.round(collections.x) : null,
          };
        });
        const expected = width === 1280 ? 104 : 16;
        assert.equal(columns.collections, expected, `${width} collections x ${columns.collections}`);
        assert.equal(columns.title, expected, `${width} dashboard title x ${columns.title}`);
        console.log(`collections ${width} x=${columns.collections}`);
      }

      const signedOut = await browser.newContext();
      const signedOutPage = await signedOut.newPage({ viewport: { width: 1280, height: 900 } });
      async function signIn() {
        await signedOut.addCookies([
          { name: "snicol_session", value: token, url: origin, httpOnly: true, sameSite: "Lax" },
          { name: "payload-token", value: "throwaway-payload-session", url: origin, httpOnly: true, sameSite: "Lax" },
        ]);
      }
      async function expectSignedOut(entry) {
        const names = (await signedOut.cookies(origin)).map((item) => item.name);
        assert.equal(names.includes("snicol_session"), false, `${entry} left ${names.join(",")}`);
        assert.equal(names.includes("payload-token"), false, `${entry} left payload-token`);
        for (const path of ["/cms", "/admin"]) {
          const response = await signedOutPage.request.get(new URL(path, origin).href, { maxRedirects: 0 });
          const location = response.headers().location ?? "";
          assert.equal(response.status(), 307, `${entry} ${path} returned ${response.status()} ${location}`);
          assert.equal(new URL(location, origin).pathname, "/login", `${entry} ${path} location ${location}`);
        }
        await signedOutPage.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
        await signedOutPage.getByRole("button", { name: "Open menu" }).click();
        await signedOutPage.getByRole("navigation", { name: "Site menu" }).getByRole("link", { name: "Sign in" }).waitFor();
        assert.equal(await signedOutPage.getByRole("button", { name: "Sign out" }).count(), 0, `${entry} menu still signed in`);
      }
      await signIn();
      const signedInAdmin = await signedOutPage.request.get(new URL("/admin", origin).href, { maxRedirects: 0 });
      assert.equal(signedInAdmin.status(), 200, `signed-in /admin returned ${signedInAdmin.status()}`);
      await signedOutPage.goto(new URL("/cms", origin).href, { waitUntil: "networkidle" });
      await signedOutPage.getByRole("button", { name: "Open menu" }).click();
      await signedOutPage.getByRole("button", { name: "Sign out" }).click();
      await signedOutPage.waitForURL((url) => url.pathname === "/login");
      await expectSignedOut("menu");
      await signIn();
      await signedOutPage.goto(new URL("/cms/logout", origin).href, { waitUntil: "networkidle" });
      await signedOutPage.waitForURL((url) => url.pathname === "/login");
      await expectSignedOut("cms logout");
      await signedOut.close();
    } finally {
      await browser.close();
    }
  } finally {
    try {
      if (mediaId !== undefined) {
        const removed = await fetch(new URL(`/cms/api/media/${mediaId}`, origin), { method: "DELETE", headers: { cookie } });
        assert.ok(removed.ok, `media delete returned ${removed.status}`);
      }
    } finally {
      process.removeListener("exit", onExit);
      cleanupRun(runId);
    }
  }
}
