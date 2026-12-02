import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHmac, randomBytes, scryptSync } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { pageHeaderRoutes } from "./routes.mjs";

const require = createRequire(resolve(dirname(fileURLToPath(import.meta.url)), "../packages/ui/package.json"));
const { ModuleKind, ScriptTarget, transpileModule } = require("typescript");
const routesSource = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../packages/ui/src/site-routes.ts"), "utf8");
const compiledRoutes = transpileModule(routesSource, {
  compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
}).outputText;
const { pageHeaderLabel } = await import(`data:text/javascript;base64,${Buffer.from(compiledRoutes).toString("base64")}`);

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const widths = [1280, 375];
const publicRoutes = pageHeaderRoutes.filter((route) => route.access === "public");

function read(relative) {
  return readFileSync(resolve(root, relative), "utf8");
}

function near(actual, expected, tolerance, label) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

for (const route of pageHeaderRoutes) {
  const source = read(route.source);
  assert.match(source, /<SitePageHeader[\s>/]/, `${route.path} does not mount SitePageHeader in ${route.source}`);
}

for (const page of ["notes", "journal"]) {
  const source = read(`apps/content/src/app/(site)/${page}/page.tsx`);
  const detail = read(`apps/content/src/app/(site)/${page}/[slug]/page.tsx`);
  assert.match(source, /export const dynamic = "force-dynamic"/, page);
  assert.match(source, /requireVerifiedSession/, page);
  assert.match(source, /index:\s*false/, page);
  assert.doesNotMatch(source, /generateStaticParams/, page);
  assert.match(detail, /export const dynamic = "force-dynamic"/, `${page} detail`);
  assert.match(detail, /requireVerifiedSession/, `${page} detail`);
  assert.match(detail, /index:\s*false/, `${page} detail`);
  assert.doesNotMatch(detail, /generateStaticParams/, `${page} detail`);
}
assert.match(read("apps/content/src/payload.config.ts"), /\/admin\/account#CmsAccountView/);
assert.match(read("apps/content/src/payload.config.ts"), /beforeDashboard:\s*\["\/admin\/intro#CmsIntro"\]/);
for (const collection of ["Posts.ts", "Media.ts", "Users.ts", "private-writing.ts", "ApiKeys.ts"]) {
  const source = read(`apps/content/src/collections/${collection}`);
  assert.match(source, /\/admin\/collection-list#CmsCollectionList/, collection);
  assert.match(source, /Description:\s*"\/admin\/document#CmsDocumentHeader"/, collection);
  assert.doesNotMatch(source, /edit:\s*\{/, collection);
}
console.log(`source mount ok (${pageHeaderRoutes.length} routes)`);

const origin = process.env.HEADER_ORIGIN ?? "http://127.0.0.1:43102";

async function originUp() {
  try {
    const response = await fetch(new URL("/", origin), { redirect: "manual" });
    return response.status === 200;
  } catch {
    return false;
  }
}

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
  process.env.DATABASE_URL = `postgresql://payload@127.0.0.1:${port}/snicol_headers`;
  process.env.DATABASE_URL_UNPOOLED = process.env.DATABASE_URL;
}

function envLine(name, value) {
  return `${name}=${value.replaceAll("$", "\\$")}`;
}

function authSecretFrom(file) {
  if (!existsSync(file)) return undefined;
  const value = readFileSync(file, "utf8").match(/^SNICOL_AUTH_SECRET=(.+)$/m)?.[1]?.trim();
  return value && value.length >= 64 ? value : undefined;
}

function ensureEnv() {
  const contentEnv = resolve(root, "apps/content/.env.local");
  const homeEnv = resolve(root, "apps/home/.env.local");
  // Next uses an existing process env value instead of .env.local, so the launch secret is the one already in the file.
  const savedSecret = authSecretFrom(contentEnv) ?? authSecretFrom(homeEnv);
  if (savedSecret) process.env.SNICOL_AUTH_SECRET = savedSecret;
  if (!process.env.PAYLOAD_SECRET) process.env.PAYLOAD_SECRET = randomBytes(24).toString("hex");
  if (!process.env.SNICOL_AUTH_SECRET) process.env.SNICOL_AUTH_SECRET = randomBytes(32).toString("hex");
  if (!process.env.SNICOL_AUTH_PASSWORD_HASH) process.env.SNICOL_AUTH_PASSWORD_HASH = throwawayPasswordHash();
  if (!existsSync(contentEnv)) {
    writeFileSync(
      contentEnv,
      [
        envLine("DATABASE_URL", process.env.DATABASE_URL),
        envLine("DATABASE_URL_UNPOOLED", process.env.DATABASE_URL_UNPOOLED),
        envLine("PAYLOAD_SECRET", process.env.PAYLOAD_SECRET),
        envLine("SNICOL_AUTH_SECRET", process.env.SNICOL_AUTH_SECRET),
        envLine("SNICOL_AUTH_PASSWORD_HASH", process.env.SNICOL_AUTH_PASSWORD_HASH),
        "",
      ].join("\n"),
    );
  }
  if (!existsSync(homeEnv)) {
    writeFileSync(
      homeEnv,
      [
        envLine("SNICOL_AUTH_SECRET", process.env.SNICOL_AUTH_SECRET),
        envLine("SNICOL_AUTH_PASSWORD_HASH", process.env.SNICOL_AUTH_PASSWORD_HASH),
        "",
      ].join("\n"),
    );
  }
}

async function measure(page, path, width) {
  await page.setViewportSize({ width, height: width === 1280 ? 900 : 800 });
  const response = await page.goto(new URL(path, origin).href, { waitUntil: "networkidle" });
  assert.equal(response?.status(), 200, `${path} returned ${response?.status()} at ${width}`);
  const landed = new URL(page.url()).pathname;
  assert.equal(landed, path, `${path} landed on ${landed} at ${width}`);
  await page.evaluate(() => document.fonts.ready);
  const box = await page.evaluate(() => {
    const header = document.querySelector("[data-snicol-page-header]");
    const label = header?.querySelector(".section-label, nav[aria-label='Breadcrumb']");
    const title = header?.querySelector("h1");
    const read = (element) => {
      if (!(element instanceof HTMLElement)) return null;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        text: element.innerText.replace(/\s+/g, " ").trim(),
        source: element.textContent.replace(/\s+/g, " ").trim(),
        x: rect.x,
        y: rect.y,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        lineHeight: style.lineHeight,
      };
    };
    return {
      firstLine: header?.getAttribute("data-first-line") ?? null,
      headings: document.querySelectorAll("h1").length,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      label: read(label),
      title: read(title),
    };
  });
  if (path === "/notes" || path === "/journal") {
    const cache = response?.headers()["cache-control"] ?? "";
    assert.match(cache, /\bprivate\b/, `${path} cache at ${width}: ${cache}`);
    assert.match(cache, /\bno-store\b/, `${path} cache at ${width}: ${cache}`);
    const robots = await page.locator('meta[name="robots"]').getAttribute("content");
    assert.match(robots ?? "", /noindex/, `${path} robots at ${width}: ${robots}`);
  }
  assert.equal(box.firstLine, "label", `${path} first line at ${width}`);
  assert.equal(box.headings, 1, `${path} h1 count at ${width}`);
  assert.ok(box.scrollWidth <= box.clientWidth + 1, `${path} scrolls sideways at ${width}`);
  assert.ok(box.label, `${path} is missing a label at ${width}`);
  assert.ok(box.title, `${path} is missing a title at ${width}`);
  if (path.split("/").length <= 2) {
    assert.equal(box.label.source, pageHeaderLabel(path), `${path} label is not its group at ${width}`);
    assert.notEqual(box.label.source, box.title.source, `${path} label repeats the title at ${width}`);
  }
  const wide = width > 640;
  near(box.label.y, 236, 1.25, `${path} label y ${width}`);
  near(Number.parseFloat(box.label.fontSize), 14, 0.2, `${path} label size ${width}`);
  assert.equal(box.label.fontWeight, "400", `${path} label weight ${width}`);
  near(Number.parseFloat(box.label.lineHeight), 21, 0.3, `${path} label line-height ${width}`);
  near(box.title.y, 289, 1.25, `${path} title y ${width}`);
  near(Number.parseFloat(box.title.fontSize), wide ? 56 : 40, 0.2, `${path} title size ${width}`);
  assert.equal(box.title.fontWeight, "500", `${path} title weight ${width}`);
  near(Number.parseFloat(box.title.lineHeight), wide ? 54.88 : 39.2, 0.35, `${path} title line-height ${width}`);
  near(box.label.x, box.title.x, 1, `${path} label and title x ${width}`);
  console.log(
    `${path} ${width} label y=${box.label.y.toFixed(1)} x=${box.label.x.toFixed(1)} ${box.label.fontSize}/${box.label.fontWeight}/${box.label.lineHeight} title y=${box.title.y.toFixed(1)} x=${box.title.x.toFixed(1)} ${box.title.fontSize}/${box.title.fontWeight}/${box.title.lineHeight} "${box.title.text}"`,
  );
  if (width === 1280 && (path === "/portfolio" || path === "/now")) {
    const tops = await page.evaluate(() =>
      [...document.querySelectorAll("main img")].map((img) => img.getBoundingClientRect().top),
    );
    assert.ok(tops.length > 0, `${path} has no content image at ${width}`);
    for (const top of tops) {
      assert.ok(top >= 235.5, `${path} image top ${top.toFixed(1)} is inside the scene band`);
    }
    console.log(`${path} ${width} image tops ${tops.map((top) => top.toFixed(1)).join(", ")}`);
  }
}

let launched = false;
if (!(await originUp())) {
  ensurePostgres();
  ensureEnv();
  // Next expands $ inside an env value that is already set, which breaks the scrypt hash.
  delete process.env.SNICOL_AUTH_PASSWORD_HASH;
  const runId = `headers-${process.pid}`;
  const launch = spawnSync("node", [".agents/skills/verify-snicol-com/helpers/lifecycle.mjs", "launch"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, SNICOL_VERIFY_RUN_ID: runId },
  });
  assert.equal(launch.status, 0, "header check could not launch the local proxy");
  launched = true;
  process.env.SNICOL_VERIFY_RUN_ID = runId;
}

function sessionToken() {
  const fromFile = authSecretFrom(resolve(root, "apps/content/.env.local"));
  const secret = process.env.SNICOL_AUTH_SECRET || fromFile;
  assert.ok(secret && secret.length >= 64, "SNICOL_AUTH_SECRET is missing");
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
  const payload = Buffer.from(JSON.stringify({ v: 1, sub: "spencer", exp })).toString("base64url");
  const mac = createHmac("sha256", Buffer.from(secret, "hex")).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

function throwawayPasswordHash() {
  const salt = Buffer.from("snicol-header-check", "utf8").subarray(0, 16);
  const digest = scryptSync("throwaway-local-only", salt, 32, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return ["snicol-scrypt-v1", 16384, 8, 1, 32, salt.toString("base64url"), digest.toString("base64url")].join("$");
}

async function readBar(page) {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const wordmark = document.querySelector("a.site-shell-wordmark");
    const home = document.querySelector('.site-shell-nav a[href="/"]');
    const frame = document.querySelector(".site-shell-bar .site-frame");
    const wordBox = wordmark.getBoundingClientRect();
    const homeBox = home.getBoundingClientRect();
    const frameBox = frame.getBoundingClientRect();
    const frameStyle = getComputedStyle(frame);
    const wordStyle = getComputedStyle(wordmark);
    const probe = document.createElement("span");
    probe.textContent = wordmark.innerText;
    probe.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;display:inline;";
    probe.style.font = wordStyle.font;
    probe.style.letterSpacing = wordStyle.letterSpacing;
    probe.style.lineHeight = wordStyle.lineHeight;
    document.body.appendChild(probe);
    const probeBox = probe.getBoundingClientRect();
    probe.remove();
    return {
      wordX: wordBox.x,
      wordW: wordBox.width,
      wordH: wordBox.height,
      wordRight: wordBox.right,
      homeX: homeBox.x,
      frameX: frameBox.x + Number.parseFloat(frameStyle.paddingLeft),
      gap: Number.parseFloat(frameStyle.columnGap || frameStyle.gap),
      probeW: probeBox.width,
      probeH: probeBox.height,
    };
  });
}

function assertBar(bar, label) {
  near(bar.wordX, bar.frameX, 1, `${label} wordmark x`);
  near(bar.wordW, bar.probeW, 1, `${label} wordmark width`);
  near(bar.wordH, bar.probeH, 1, `${label} wordmark height`);
  near(bar.homeX, bar.wordRight + bar.gap, 1, `${label} home link x`);
  console.log(
    `${label} wordmark ${bar.wordW.toFixed(1)}x${bar.wordH.toFixed(1)} at x ${bar.wordX.toFixed(1)} home x=${bar.homeX.toFixed(1)}`,
  );
}

async function assertWordmark(browser) {
  const context = await browser.newContext({
    colorScheme: "light",
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  const requests = [];
  const onRequest = (request) => {
    const url = request.url();
    if (url.includes("spencer_profile_cartoon") || url.includes("/icons/home-")) requests.push(url);
  };
  page.on("request", onRequest);
  await page.goto(new URL("/about", origin).href, { waitUntil: "networkidle" });
  assertBar(await readBar(page), "light 1280");
  assert.equal(
    requests.some((url) => url.includes("spencer_profile_cartoon")),
    false,
    `wide nav requested the profile jpg: ${requests.join(" ")}`,
  );
  assert.equal(
    requests.some((url) => url.includes("/icons/home-32")),
    true,
    `wide nav did not fetch home-32: ${requests.join(" ")}`,
  );
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto(new URL("/about", origin).href, { waitUntil: "networkidle" });
  assertBar(await readBar(page), "dark 1280");
  requests.length = 0;
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(new URL("/about", origin).href, { waitUntil: "networkidle" });
  assert.equal(
    requests.some((url) => url.includes("spencer_profile_cartoon") || url.includes("/icons/home-")),
    false,
    `phone nav fetched home art: ${requests.join(" ")}`,
  );
  page.off("request", onRequest);
  await context.close();
}

const browser = await chromium.launch();
try {
  await assertWordmark(browser);
  const page = await browser.newPage({ colorScheme: "light" });
  const cookies = await page.context().cookies();
  assert.equal(
    cookies.some((cookie) => cookie.name === "snicol_session"),
    false,
    "the unsigned header check already has a session cookie",
  );
  for (const path of ["/notes", "/journal"]) {
    const response = await fetch(new URL(path, origin), { redirect: "manual" });
    const location = response.headers.get("location");
    const target = location ? `${new URL(location, origin).pathname}${new URL(location, origin).search}` : location;
    assert.equal(response.status, 307, `${path} signed out returned ${response.status}`);
    assert.equal(target, `/login?next=${encodeURIComponent(path)}`, `${path} signed out location ${target}`);
  }
  for (const route of publicRoutes) {
    for (const width of widths) {
      await measure(page, route.path, width);
    }
  }
  const gated = pageHeaderRoutes.filter((route) => route.access === "gated" && route.path.split("/").length <= 2);
  for (const path of ["/notes", "/journal", "/admin"]) {
    assert.equal(
      gated.some((route) => route.path === path),
      true,
      `${path} must be measured with a session cookie`,
    );
  }
  await page.context().addCookies([
    { name: "snicol_session", value: sessionToken(), url: origin, httpOnly: true, sameSite: "Lax" },
  ]);
  for (const route of gated) {
    for (const width of widths) {
      await measure(page, route.path, width);
    }
  }
} finally {
  await browser.close();
  if (launched && process.env.SNICOL_VERIFY_RUN_ID) {
    spawnSync("node", [".agents/skills/verify-snicol-com/helpers/lifecycle.mjs", "cleanup"], {
      cwd: root,
      stdio: "inherit",
      env: process.env,
    });
  }
}

console.log("check:headers passed");
