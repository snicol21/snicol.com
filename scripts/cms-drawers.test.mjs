import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function command(bin, args) {
  return spawnSync(bin, args, { cwd: root, stdio: "inherit", env: process.env });
}

function usePostgresBin() {
  const rootDir = "/usr/lib/postgresql";
  if (!existsSync(rootDir)) return;
  const versions = readdirSync(rootDir).sort();
  const latest = versions.at(-1);
  if (!latest) return;
  const bin = `${rootDir}/${latest}/bin`;
  if (!process.env.PATH?.split(":").includes(bin)) process.env.PATH = `${bin}:${process.env.PATH ?? ""}`;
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
  usePostgresBin();
  const port = "54329";
  const ready = spawnSync("pg_isready", ["-h", "127.0.0.1", "-p", port], { encoding: "utf8" });
  if (ready.status !== 0) {
    if (spawnSync("initdb", ["--version"], { encoding: "utf8" }).status !== 0) {
      assert.equal(command("sudo", ["apt-get", "update"]).status, 0, "apt-get update failed");
      assert.equal(command("sudo", ["apt-get", "install", "-y", "postgresql"]).status, 0, "postgresql install failed");
      usePostgresBin();
    }
    const data = "/tmp/snicol-headers-pg";
    mkdirSync(data, { recursive: true });
    if (!existsSync(`${data}/PG_VERSION`)) {
      assert.equal(
        command("initdb", ["-D", data, "-U", "payload", "--auth=trust", "--no-instructions"]).status,
        0,
        "initdb failed",
      );
    }
    assert.equal(
      command("pg_ctl", ["-D", data, "-l", `${data}/log`, "-o", `-p ${port} -k /tmp`, "start"]).status,
      0,
      "pg_ctl start failed",
    );
  }
  process.env.DATABASE_URL = `postgresql://payload@127.0.0.1:${port}/snicol_headers`;
  process.env.DATABASE_URL_UNPOOLED = process.env.DATABASE_URL;
  const listed = spawnSync(
    "psql",
    ["-h", "127.0.0.1", "-p", port, "-U", "payload", "-d", "postgres", "-tAc", "SELECT 1 FROM pg_database WHERE datname = 'snicol_headers'"],
    { encoding: "utf8" },
  );
  if (!listed.stdout?.includes("1")) {
    assert.equal(
      command("createdb", ["-h", "127.0.0.1", "-p", port, "-U", "payload", "snicol_headers"]).status,
      0,
      "createdb failed",
    );
  }
}

function ensureEnv() {
  const contentEnv = resolve(root, "apps/content/.env.local");
  const existing = readEnvFile(contentEnv);
  if (!process.env.DATABASE_URL) process.env.DATABASE_URL = existing.DATABASE_URL;
  if (!process.env.PAYLOAD_SECRET) process.env.PAYLOAD_SECRET = existing.PAYLOAD_SECRET ?? randomBytes(24).toString("hex");
  if (!process.env.SNICOL_AUTH_SECRET) {
    process.env.SNICOL_AUTH_SECRET = existing.SNICOL_AUTH_SECRET ?? randomBytes(32).toString("hex");
  }
  if (!existsSync(contentEnv)) {
    writeFileSync(
      contentEnv,
      `DATABASE_URL=${process.env.DATABASE_URL}\nDATABASE_URL_UNPOOLED=${process.env.DATABASE_URL}\nPAYLOAD_SECRET=${process.env.PAYLOAD_SECRET}\nSNICOL_AUTH_SECRET=${process.env.SNICOL_AUTH_SECRET}\n`,
    );
  }
  const homeEnv = resolve(root, "apps/home/.env.local");
  if (!existsSync(homeEnv)) writeFileSync(homeEnv, `SNICOL_AUTH_SECRET=${process.env.SNICOL_AUTH_SECRET}\n`);
}

function signSession(secretHex, nowMs) {
  const exp = Math.floor(nowMs / 1000) + 7 * 24 * 60 * 60;
  const payload = Buffer.from(JSON.stringify({ v: 1, sub: "spencer", exp })).toString("base64url");
  const mac = createHmac("sha256", Buffer.from(secretHex, "hex")).update(payload).digest("base64url");
  return `${payload}.${mac}`;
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
  const preferred = process.env.DRAWER_ORIGIN ?? "http://127.0.0.1:43102";
  let origin = preferred;
  let launched = false;
  if (!(await originUp(origin))) {
    ensurePostgres();
    ensureEnv();
    const runId = `drawers-${process.pid}`;
    const launch = spawnSync("node", [".agents/skills/verify-snicol-com/helpers/lifecycle.mjs", "launch"], {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, SNICOL_VERIFY_RUN_ID: runId },
    });
    assert.equal(launch.status, 0, "drawer test could not launch the local proxy");
    launched = true;
    process.env.SNICOL_VERIFY_RUN_ID = runId;
    origin = "http://127.0.0.1:43102";
  }
  const env = {
    ...readEnvFile(resolve(root, "apps/content/.env.local")),
    ...process.env,
  };
  const token = signSession(env.SNICOL_AUTH_SECRET, Date.now());
  const cookie = `snicol_session=${token}`;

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
    const filename = "drawer-proof.png";

    const browser = await chromium.launch();
    try {
      const context = await browser.newContext();
      await context.addCookies([{ name: "snicol_session", value: token, url: origin, httpOnly: true, sameSite: "Lax" }]);
      const page = await context.newPage({ viewport: { width: 1280, height: 900 } });
      await page.goto(new URL(`/cms/collections/posts/${postId}`, origin).href, { waitUntil: "networkidle" });
      const pageHeaders = await page.locator("[data-snicol-page-header]").count();
      assert.equal(pageHeaders, 1, `edit page headers ${pageHeaders}`);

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
      const offset = await listDialog.evaluate((dialog) => {
        const list = dialog.querySelector(".collection-list, table");
        if (!(list instanceof HTMLElement)) return null;
        return Math.round(list.getBoundingClientRect().top - dialog.getBoundingClientRect().top);
      });
      assert.ok(offset !== null && offset < 160, `list starts ${offset}px below the drawer`);
      console.log(`list drawer top offset ${offset}px`);
      const fileRow = listDialog.getByRole("row", { name: new RegExp(filename) });
      await fileRow.getByRole("button", { name: filename }).or(fileRow.getByRole("link", { name: filename })).click();
      await listDialog.waitFor({ state: "hidden" });
      assert.match(page.url(), new RegExp(`/cms/collections/posts/${postId}`), page.url());
      await cover.getByText(filename).waitFor();
      assert.equal(await page.locator("[data-snicol-page-header]").count(), 1, "edit page lost its single header");
      console.log(`cover selected ${filename}`);
    } finally {
      await browser.close();
    }
  } finally {
    if (launched && process.env.SNICOL_VERIFY_RUN_ID) {
      spawnSync("node", [".agents/skills/verify-snicol-com/helpers/lifecycle.mjs", "cleanup"], {
        cwd: root,
        stdio: "inherit",
        env: process.env,
      });
    }
  }
});
