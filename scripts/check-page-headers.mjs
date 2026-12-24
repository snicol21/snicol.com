import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { installCreatedEnvCleanup, writeEnvFileIfMissing } from "./header-env-files.mjs";
import { databaseUrlFromEnv, issueOwnerSessionToken } from "./owner-session.mjs";
import { pageHeaderRoutes } from "./routes.mjs";

const require = createRequire(resolve(dirname(fileURLToPath(import.meta.url)), "../packages/ui/package.json"));
const { ModuleKind, ScriptTarget, transpileModule } = require("typescript");
const routesSource = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../packages/ui/src/site-routes.ts"), "utf8");
const compiledRoutes = transpileModule(routesSource, {
  compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
}).outputText;
const { pageHeaderLabel, routeCrumb, showsBackControl } = await import(
  `data:text/javascript;base64,${Buffer.from(compiledRoutes).toString("base64")}`,
);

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
  assert.match(source, new RegExp(`requireSectionSession\\("/${page}", "${page}"\\)`), page);
  assert.doesNotMatch(source, /requireVerifiedSession/, page);
  assert.match(source, /index:\s*false/, page);
  assert.doesNotMatch(source, /generateStaticParams/, page);
  assert.match(detail, /export const dynamic = "force-dynamic"/, `${page} detail`);
  assert.match(detail, new RegExp(`requireSectionSession\\(\`/${page}/\\$\\{slug\\}\`, "${page}"\\)`), `${page} detail`);
  assert.doesNotMatch(detail, /requireVerifiedSession/, `${page} detail`);
  assert.match(detail, /index:\s*false/, `${page} detail`);
  assert.doesNotMatch(detail, /generateStaticParams/, `${page} detail`);
}
assert.match(read("apps/home/src/app/admin/page.tsx"), /requireOwnerSession\("\/admin"\)/);
assert.doesNotMatch(read("apps/home/src/app/admin/page.tsx"), /requireVerifiedSession|requireSession\(/);
assert.match(read("apps/home/src/app/account/security/page.tsx"), /requireSession\("\/account\/security"\)/);
assert.match(read("apps/content/src/payload.config.ts"), /\/admin\/account#CmsAccountView/);
assert.match(read("apps/content/src/payload.config.ts"), /beforeDashboard:\s*\["\/admin\/intro#CmsIntro"\]/);
for (const collection of ["Posts.ts", "Projects.ts", "Media.ts", "Users.ts", "private-writing.ts", "Til.ts", "ApiKeys.ts"]) {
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

const createdEnvFiles = [];
const cleanupCreatedEnv = installCreatedEnvCleanup(createdEnvFiles, () => {
  if (launched && process.env.SNICOL_VERIFY_RUN_ID) {
    spawnSync("node", [".agents/skills/verify-snicol-com/helpers/lifecycle.mjs", "cleanup"], {
      cwd: root,
      stdio: "inherit",
      env: process.env,
    });
  }
});

function ensureEnv() {
  const contentEnv = resolve(root, "apps/content/.env.local");
  const homeEnv = resolve(root, "apps/home/.env.local");
  // Next uses an existing process env value instead of .env.local, so the launch secret is the one already in the file.
  const savedSecret = authSecretFrom(contentEnv) ?? authSecretFrom(homeEnv);
  if (savedSecret) process.env.SNICOL_AUTH_SECRET = savedSecret;
  if (!process.env.PAYLOAD_SECRET) process.env.PAYLOAD_SECRET = randomBytes(24).toString("hex");
  if (!process.env.SNICOL_AUTH_SECRET) process.env.SNICOL_AUTH_SECRET = randomBytes(32).toString("hex");
  writeEnvFileIfMissing(
    contentEnv,
    [
      envLine("DATABASE_URL", process.env.DATABASE_URL),
      envLine("DATABASE_URL_UNPOOLED", process.env.DATABASE_URL_UNPOOLED),
      envLine("PAYLOAD_SECRET", process.env.PAYLOAD_SECRET),
      envLine("SNICOL_AUTH_SECRET", process.env.SNICOL_AUTH_SECRET),
      "",
    ].join("\n"),
    createdEnvFiles,
  );
  writeEnvFileIfMissing(
    homeEnv,
    [
      envLine("SNICOL_AUTH_SECRET", process.env.SNICOL_AUTH_SECRET),
      envLine("CONTENT_ORIGIN", process.env.CONTENT_ORIGIN ?? "http://127.0.0.1:3004"),
      "",
    ].join("\n"),
    createdEnvFiles,
  );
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
    const mobile = window.innerWidth < 640;
    const label = header?.querySelector(
      mobile ? ".section-label, .snicol-page-header__mobile-back" : ".section-label, .snicol-page-header__crumbs",
    );
    const title = header?.querySelector("h1");
    const pinkEl = header?.querySelector(".section-label") ?? null;
    const trailEl = header?.querySelector(".snicol-page-header__trail") ?? null;
    const labelRow = header?.querySelector(".snicol-page-header__label-row") ?? null;
    const titleRow = header?.querySelector(".snicol-page-header__title-row") ?? null;
    const leading = header?.querySelector(".snicol-page-header__leading") ?? null;
    const trailRect = trailEl instanceof HTMLElement ? trailEl.getBoundingClientRect() : null;
    const read = (element) => {
      if (!(element instanceof HTMLElement)) return null;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        text: element.innerText.replace(/\s+/g, " ").trim(),
        source: element.textContent.replace(/\s+/g, " ").trim(),
        x: rect.x,
        y: rect.y,
        bottom: rect.bottom,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        lineHeight: style.lineHeight,
      };
    };
    const backButton = document.querySelector(".site-shell-back");
    const backRect = backButton instanceof HTMLElement ? backButton.getBoundingClientRect() : null;
    const wordRect = document.querySelector("a.site-shell-wordmark")?.getBoundingClientRect() ?? null;
    const barRect = document.querySelector(".site-shell-bar")?.getBoundingClientRect() ?? null;
    const current = header?.querySelector("[aria-current='page']");
    const ellipsis = header?.querySelector(".snicol-page-header__ellipsis");
    const crumbItems = [...(header?.querySelectorAll(".snicol-page-header__crumbs > li") ?? [])];
    const crumbLink = mobile
      ? header?.querySelector(".snicol-page-header__mobile-back")
      : header?.querySelector(".snicol-page-header__crumbs a");
    const crumbList = mobile
      ? header?.querySelector(".snicol-page-header__mobile-back")
      : header?.querySelector(".snicol-page-header__crumbs");
    const lineCount = (element) => {
      const text = [...element.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0);
      if (!text) return element.getClientRects().length;
      const range = document.createRange();
      range.selectNodeContents(text);
      return range.getClientRects().length;
    };
    const heading = title instanceof HTMLElement ? title : null;
    let linesWithoutMark = null;
    if (heading && leading instanceof HTMLElement && heading.contains(leading)) {
      leading.style.display = "none";
      linesWithoutMark = lineCount(heading);
      leading.style.display = "";
    }
    return {
      firstLine: header?.getAttribute("data-first-line") ?? null,
      headings: document.querySelectorAll("h1").length,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      label: read(label),
      title: read(title),
      pink: read(pinkEl),
      trail: trailRect ? { y: trailRect.y, bottom: trailRect.bottom } : null,
      leadingInLabel: Boolean(labelRow && leading && labelRow.contains(leading)),
      leadingInTitle: Boolean(titleRow && leading && titleRow.contains(leading)),
      leadingInHeading: Boolean(heading && leading && heading.contains(leading)),
      leadingInTrail: Boolean(trailEl && leading && trailEl.contains(leading)),
      leadingY: leading instanceof HTMLElement ? leading.getBoundingClientRect().y : null,
      titleWidth: title instanceof HTMLElement ? title.getBoundingClientRect().width : null,
      titleRowWidth: titleRow instanceof HTMLElement ? titleRow.getBoundingClientRect().width : null,
      titleLines: title instanceof HTMLElement ? lineCount(title) : 0,
      titleLinesWithoutMark: linesWithoutMark,
      crumbFont: crumbLink instanceof HTMLElement ? getComputedStyle(crumbLink).fontSize : null,
      crumbListHeight: crumbList instanceof HTMLElement ? crumbList.getBoundingClientRect().height : null,
      back: backRect
        ? {
            width: backRect.width,
            height: backRect.height,
            x: backRect.x,
            gap: wordRect ? wordRect.x - backRect.right : null,
          }
        : null,
      barHeight: barRect?.height ?? null,
      wordX: wordRect?.x ?? null,
      currentCrumb: current instanceof HTMLElement ? (current.textContent ?? "").trim() : "",
      currentScroll: current instanceof HTMLElement ? current.scrollWidth : 0,
      currentClient: current instanceof HTMLElement ? current.clientWidth : 0,
      ellipsis: ellipsis instanceof HTMLElement ? getComputedStyle(ellipsis).display : "absent",
      middleDisplays: crumbItems
        .filter((item, index) => index > 0 && index < crumbItems.length - 1 && !item.classList.contains("snicol-page-header__ellipsis"))
        .map((item) => getComputedStyle(item).display),
      crumbBoxes: mobile
        ? (() => {
            const link = header?.querySelector(".snicol-page-header__mobile-back");
            if (!(link instanceof HTMLElement)) return [];
            const rect = link.getBoundingClientRect();
            return [{ x: rect.x, right: rect.right }];
          })()
        : crumbItems
            .filter((item) => item instanceof HTMLElement && getComputedStyle(item).display !== "none")
            .flatMap((item) => {
              const text = item.querySelector("a, span");
              if (!(text instanceof HTMLElement)) return [];
              const rect = text.getBoundingClientRect();
              return [{ x: rect.x, right: rect.right }];
            }),
      hitHeight: (() => {
        const link = mobile
          ? header?.querySelector(".snicol-page-header__mobile-back")
          : header?.querySelector(".snicol-page-header__crumbs a");
        if (!(link instanceof HTMLElement)) return null;
        if (mobile) return link.getBoundingClientRect().height;
        return Number.parseFloat(getComputedStyle(link, "::after").height);
      })(),
      mobileBackHref: header?.querySelector(".snicol-page-header__mobile-back")?.getAttribute("href") ?? null,
      crumbsDisplay: (() => {
        const list = header?.querySelector(".snicol-page-header__crumbs");
        return list instanceof HTMLElement ? getComputedStyle(list).display : "absent";
      })(),
    };
  });
  if (path === "/notes" || path === "/journal") {
    const cache = response?.headers()["cache-control"] ?? "";
    assert.match(cache, /\bprivate\b/, `${path} cache at ${width}: ${cache}`);
    assert.match(cache, /\bno-store\b/, `${path} cache at ${width}: ${cache}`);
    const robots = await page.locator('meta[name="robots"]').getAttribute("content");
    assert.match(robots ?? "", /noindex/, `${path} robots at ${width}: ${robots}`);
  }
  const home = path === "/";
  assert.equal(box.firstLine, home ? "label" : "breadcrumb", `${path} first line at ${width}`);
  assert.equal(box.headings, 1, `${path} h1 count at ${width}`);
  assert.ok(box.scrollWidth <= box.clientWidth + 1, `${path} scrolls sideways at ${width}`);
  assert.ok(box.label, `${path} is missing a label at ${width}`);
  assert.ok(box.title, `${path} is missing a title at ${width}`);
  if (home) {
    assert.equal(box.label.source, pageHeaderLabel("/"), `${path} label at ${width}`);
    assert.equal(box.back, null, `${path} reserves a back control at ${width}`);
  } else {
    if (showsBackControl(path)) {
      assert.ok(box.back, `${path} hides Back at ${width}`);
      near(box.back.width, 44, 1, `${path} back width ${width}`);
      near(box.back.height, 44, 1, `${path} back height ${width}`);
      near(box.back.gap, 8, 1, `${path} back gap ${width}`);
    } else {
      assert.equal(box.back, null, `${path} shows Back at ${width}`);
    }
    if (width < 640) {
      assert.equal(box.crumbsDisplay, "none", `${path} still shows the crumb list at ${width}`);
      assert.ok(box.mobileBackHref, `${path} is missing the mobile parent link at ${width}`);
      assert.match(box.label.source, /‹/, `${path} mobile trail misses the parent link at ${width}`);
      near(box.crumbListHeight, 44, 1, `${path} mobile parent height ${width}`);
    } else {
      assert.match(box.label.source, /Home/, `${path} trail misses Home at ${width}`);
      if (path.split("/").length <= 2) {
        assert.equal(box.currentCrumb, routeCrumb(path, "current").label, `${path} crumb at ${width}`);
      }
    }
  }
  assert.notEqual(box.label.source, box.title.source, `${path} label repeats the title at ${width}`);
  near(box.barHeight, width === 375 ? 61 : 64, 1, `${path} bar height ${width}`);
  const wide = width > 640;
  near(box.label.y, 236, 1.25, `${path} label y ${width}`);
  near(Number.parseFloat(box.label.fontSize), 14, 0.2, `${path} label size ${width}`);
  assert.equal(box.label.fontWeight, "400", `${path} label weight ${width}`);
  near(Number.parseFloat(box.label.lineHeight), 21, 0.3, `${path} label line-height ${width}`);
  if (home) {
    near(box.title.y, 289, 1.25, `${path} title y ${width}`);
    assert.equal(box.trail, null, `${path} shows a trail at ${width}`);
    assert.equal(box.leadingInLabel, box.leadingY !== null, `${path} mark left the label row at ${width}`);
  } else {
    assert.ok(box.trail, `${path} is missing a trail at ${width}`);
    assert.equal(box.leadingInTrail, false, `${path} mark stayed on the trail at ${width}`);
    if (path.split("/").length <= 2) {
      assert.equal(box.pink?.source, pageHeaderLabel(path), `${path} pink label at ${width}`);
    }
    if (path === "/cms" || path.startsWith("/cms/")) {
      assert.equal(box.pink?.source, "Editor", `${path} pink label at ${width}`);
      assert.equal(box.currentCrumb === "CMS" || box.label.source.includes("CMS"), true, `${path} crumb lost CMS at ${width}`);
    }
    if (box.pink) {
      assert.ok(box.trail.bottom <= box.pink.y + 1, `${path} trail is below the pink label at ${width}`);
      assert.ok(box.pink.bottom <= box.title.y + 1, `${path} pink label is below the title at ${width}`);
      near(box.pink.y - box.trail.bottom, 24, 1, `${path} trail-to-label gap ${width}`);
      near(box.title.y - box.pink.bottom, 32, 1.5, `${path} label-to-title gap ${width}`);
      near(box.pink.x, box.title.x, 1, `${path} pink label x ${width}`);
      if (box.leadingY !== null) {
        assert.equal(box.leadingInLabel, true, `${path} mark left the label row at ${width}`);
        near(box.leadingY, box.pink.y, 1, `${path} mark y ${width}`);
      }
      console.log(
        `${path} ${width} trail-to-label=${(box.pink.y - box.trail.bottom).toFixed(1)} label-to-title=${(box.title.y - box.pink.bottom).toFixed(1)}`,
      );
    } else if (box.leadingY !== null) {
      assert.equal(box.leadingInHeading, true, `${path} mark is not inline in the title at ${width}`);
      if (box.titleLines > 1 && box.titleWidth !== null && box.titleRowWidth !== null) {
        near(box.titleWidth, Math.min(box.titleRowWidth, 800), 8, `${path} title is narrowed by the mark at ${width}`);
      }
      if (box.titleLinesWithoutMark !== null) {
        assert.ok(
          box.titleLines === box.titleLinesWithoutMark || box.titleLines === box.titleLinesWithoutMark + 1,
          `${path} title lines ${box.titleLines} vs ${box.titleLinesWithoutMark} without the mark at ${width}`,
        );
      }
      console.log(`${path} ${width} title lines=${box.titleLines} without mark=${box.titleLinesWithoutMark} width=${box.titleWidth?.toFixed(1)} row=${box.titleRowWidth?.toFixed(1)}`);
    }
  }
  if (!home && box.crumbFont) {
    near(Number.parseFloat(box.crumbFont), 14, 0.2, `${path} crumb size ${width}`);
    if (width >= 640) near(box.crumbListHeight, 21, 0.6, `${path} crumb list height ${width}`);
  }
  if (path === "/cms") {
    const tab = await page.title();
    assert.match(tab, /^CMS\b/, `${path} tab title ${tab}`);
    assert.doesNotMatch(tab, /Dashboard/, `${path} tab title ${tab}`);
  }
  near(Number.parseFloat(box.title.fontSize), wide ? 56 : 40, 0.2, `${path} title size ${width}`);
  assert.equal(box.title.fontWeight, "500", `${path} title weight ${width}`);
  near(Number.parseFloat(box.title.lineHeight), wide ? 54.88 : 39.2, 0.35, `${path} title line-height ${width}`);
  near(box.label.x, box.title.x, 1, `${path} label and title x ${width}`);
  if (!home && box.crumbBoxes.length > 0) {
    near(box.crumbBoxes[0].x, box.title.x, 1, `${path} first crumb x ${width}`);
    const gaps = box.crumbBoxes.slice(1).map((item, index) => item.x - box.crumbBoxes[index].right);
    for (const gap of gaps) near(gap, 18, 2.5, `${path} crumb gap ${width} ${gaps.map((value) => value.toFixed(1)).join(",")}`);
    if (gaps.length > 1) {
      for (const gap of gaps) {
        near(gap, gaps[0], 1, `${path} crumb gaps ${width} ${gaps.map((value) => value.toFixed(1)).join(",")}`);
      }
    }
    if (box.hitHeight !== null) near(box.hitHeight, 44, 1, `${path} crumb hit ${width}`);
    console.log(
      `${path} ${width} crumb x=${box.crumbBoxes[0].x.toFixed(1)} title x=${box.title.x.toFixed(1)} gaps=${gaps.map((value) => value.toFixed(1)).join(",") || "none"} size=${box.crumbFont ?? "none"} list=${box.crumbListHeight?.toFixed(1) ?? "none"} hit=${box.hitHeight ?? "none"}`,
    );
  }
  remember(path, width, "light", box);
  if (path === "/portfolio/clabsi") {
    assert.equal(box.currentCrumb, "Catching bloodstream infections sooner", `${width} long crumb`);
    if (width === 375) {
      assert.equal(box.mobileBackHref, "/portfolio", "375 post uses the parent link");
      assert.match(box.label.source, /Portfolio/, "375 post parent label");
    } else {
      assert.equal(box.ellipsis, "none", "1280 trail collapsed");
      assert.deepEqual(box.middleDisplays, ["flex"], `1280 middle crumbs ${box.middleDisplays.join(",")}`);
    }
  }
  console.log(
    `${path} ${width} label y=${box.label.y.toFixed(1)} x=${box.label.x.toFixed(1)} ${box.label.fontSize}/${box.label.fontWeight}/${box.label.lineHeight} title y=${box.title.y.toFixed(1)} delta=${(box.title.y - 289).toFixed(2)} bar=${box.barHeight?.toFixed(1) ?? "missing"} back=${box.back ? `${box.back.width.toFixed(1)}x${box.back.height.toFixed(1)} gap ${box.back.gap?.toFixed(1)}` : "hidden"} pink=${box.pink ? "yes" : "no"} "${box.title.text}"`,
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
  await assertToTop(page, path, width);
}

let launched = false;
if (!(await originUp())) {
  ensurePostgres();
  ensureEnv();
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

async function sessionToken() {
  const fromFile = readFileSync(resolve(root, "apps/content/.env.local"), "utf8").match(/^DATABASE_URL=(.+)$/m)?.[1]?.trim();
  const databaseUrl = databaseUrlFromEnv() ?? fromFile;
  assert.ok(databaseUrl, "DATABASE_URL is missing");
  return issueOwnerSessionToken(databaseUrl);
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
    const back = document.querySelector(".site-shell-back");
    const backBox = back instanceof HTMLElement ? back.getBoundingClientRect() : null;
    const barBox = document.querySelector(".site-shell-bar")?.getBoundingClientRect();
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
      backX: backBox?.x ?? null,
      backRight: backBox?.right ?? null,
      backW: backBox?.width ?? null,
      backH: backBox?.height ?? null,
      barHeight: barBox?.height ?? null,
    };
  });
}

function assertBar(bar, label) {
  const nested = bar.backW !== null;
  if (nested) {
    near(bar.backX, bar.frameX, 1, `${label} back x`);
    near(bar.backW, 44, 1, `${label} back width`);
    near(bar.backH, 44, 1, `${label} back height`);
    near(bar.wordX, bar.backRight + 8, 1, `${label} back gap`);
  } else {
    near(bar.wordX, bar.frameX, 1, `${label} wordmark x`);
  }
  near(bar.wordW, bar.probeW, 1, `${label} wordmark width`);
  near(bar.wordH, bar.probeH, 1, `${label} wordmark height`);
  near(bar.homeX, bar.wordRight + bar.gap, 1, `${label} home link x`);
  near(bar.barHeight, 64, 1, `${label} bar height`);
  console.log(
    `${label} wordmark ${bar.wordW.toFixed(1)}x${bar.wordH.toFixed(1)} at x ${bar.wordX.toFixed(1)} home x=${bar.homeX.toFixed(1)} back=${nested ? `${bar.backW.toFixed(1)} gap ${(bar.wordX - bar.backRight).toFixed(1)}` : "hidden"} bar=${bar.barHeight.toFixed(1)}`,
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
  assertBar(await readBar(page), "about light 1280");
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
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  assertBar(await readBar(page), "home light 1280");
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto(new URL("/", origin).href, { waitUntil: "networkidle" });
  assertBar(await readBar(page), "home dark 1280");
  await page.goto(new URL("/about", origin).href, { waitUntil: "networkidle" });
  assertBar(await readBar(page), "about dark 1280");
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

const measured = [];

function assertSharedTitleDelta() {
  const home = new Map();
  const labeled = new Map();
  const plain = new Map();
  for (const row of measured) {
    if (row.theme !== "light" || row.titleY === null || row.post) continue;
    if (row.path === "/") home.set(row.width, row.titleY);
    else {
      const bucket = row.pink ? labeled : plain;
      const list = bucket.get(row.width) ?? [];
      list.push(row);
      bucket.set(row.width, list);
    }
  }
  for (const [width, rows] of labeled) {
    const ys = rows.map((row) => row.titleY);
    const low = Math.min(...ys);
    const high = Math.max(...ys);
    assert.ok(
      high - low <= 1,
      `${width} label title y spread ${(high - low).toFixed(2)}: ${rows.map((row) => `${row.path}=${row.titleY.toFixed(1)}`).join(" ")}`,
    );
    near(low - home.get(width), width < 640 ? 68 : 45, 1.5, `${width} label title delta from home`);
    console.log(`${width} label title y ${low.toFixed(1)} delta ${(low - home.get(width)).toFixed(1)} across ${rows.length} pages`);
  }
  for (const [width, rows] of plain) {
    const ys = rows.map((row) => row.titleY);
    const low = Math.min(...ys);
    const high = Math.max(...ys);
    assert.ok(
      high - low <= 1,
      `${width} plain title y spread ${(high - low).toFixed(2)}: ${rows.map((row) => `${row.path}=${row.titleY.toFixed(1)}`).join(" ")}`,
    );
    near(low - home.get(width), width < 640 ? 44 : 21, 1.5, `${width} plain title delta from home`);
    console.log(`${width} plain title y ${low.toFixed(1)} delta ${(low - home.get(width)).toFixed(1)} across ${rows.length} pages`);
  }
}

async function measurePost(page, width, indexPath = "/blog") {
  await page.setViewportSize({ width, height: width === 1280 ? 900 : 800 });
  await page.goto(new URL(indexPath, origin).href, { waitUntil: "networkidle" });
  const row = page.locator("a.post-row").first();
  if ((await row.count()) === 0) {
    assert.notEqual(indexPath, "/blog", "blog has no post to measure");
    console.log(`${indexPath} ${width} has no entry`);
    return;
  }
  const href = await row.getAttribute("href");
  const response = await page.goto(new URL(href, origin).href, { waitUntil: "networkidle" });
  assert.equal(response?.status(), 200, `${href} returned ${response?.status()} at ${width}`);
  await page.evaluate(() => document.fonts.ready);
  const box = await page.evaluate(() => {
    const header = document.querySelector("[data-snicol-page-header]");
    const trail = header?.querySelector(".snicol-page-header__trail");
    const title = document.querySelector(".post-hero h1");
    const meta = document.querySelector(".post-hero .blog-meta");
    const leading = document.querySelector(".post-hero-title .snicol-page-header__leading");
    const titleRow = document.querySelector(".post-hero-title");
    const trailRect = trail instanceof HTMLElement ? trail.getBoundingClientRect() : null;
    const titleRect = title instanceof HTMLElement ? title.getBoundingClientRect() : null;
    const copy = document.querySelector(".post-hero-copy");
    const copyWidth = copy instanceof HTMLElement ? copy.getBoundingClientRect().width : null;
    const leadingRect = leading instanceof HTMLElement ? leading.getBoundingClientRect() : null;
    const wordLines = (element) => {
      const text = [...element.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0);
      if (!text) return element.getClientRects().length;
      const range = document.createRange();
      range.selectNodeContents(text);
      return range.getClientRects().length;
    };
    let linesWithoutMark = null;
    if (title instanceof HTMLElement && leading instanceof HTMLElement && title.contains(leading)) {
      leading.style.display = "none";
      linesWithoutMark = wordLines(title);
      leading.style.display = "";
    }
    let delta = null;
    if (title instanceof HTMLElement && trail instanceof HTMLElement) {
      const currentY = titleRect?.y ?? title.getBoundingClientRect().y;
      trail.style.marginBottom = "0px";
      if (copy instanceof HTMLElement) copy.style.transform = "none";
      delta = currentY - title.getBoundingClientRect().y;
    }
    return {
      trail: trailRect ? { y: trailRect.y, bottom: trailRect.bottom } : null,
      title: titleRect
        ? {
            y: titleRect.y,
            x: titleRect.x,
            width: titleRect.width,
            lines: title instanceof HTMLElement ? wordLines(title) : 0,
            linesWithoutMark,
            text: title instanceof HTMLElement ? (title.innerText ?? "").replace(/\s+/g, " ").trim() : "",
          }
        : null,
      copyWidth,
      delta,
      leadingInHeading: Boolean(title && leading && title.contains(leading)),
      leadingInTitle: Boolean(titleRow && leading && titleRow.contains(leading)),
      leadingInTrail: Boolean(trail && leading && trail.contains(leading)),
      leadingY: leadingRect?.y ?? null,
      pink: header?.querySelector(".section-label") !== null,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
  assert.equal(box.pink, false, `${href} keeps a pink label at ${width}`);
  assert.ok(box.trail && box.title, `${href} is missing a trail or title at ${width}`);
  const index = measured.find((row) => row.path === indexPath && row.width === width && row.theme === "light");
  assert.ok(index, `${width} is missing the blog index measurement`);
  near(box.trail.y, index.labelY, 1.25, `${href} trail y ${width}`);
  near(box.delta, 21, 1.5, `${href} title delta ${width}`);
  assert.equal(box.leadingInTrail, false, `${href} mark stayed on the trail at ${width}`);
  assert.equal(box.leadingInHeading, true, `${href} mark is not inline in the title at ${width}`);
  if (box.title.linesWithoutMark !== null) {
    assert.ok(
      box.title.lines === box.title.linesWithoutMark || box.title.lines === box.title.linesWithoutMark + 1,
      `${href} title lines ${box.title.lines} vs ${box.title.linesWithoutMark} without the mark at ${width}`,
    );
  }
  if (box.title.lines > 1 && box.title.width !== null && box.copyWidth !== null) {
    near(box.title.width, box.copyWidth, 8, `${href} title width ${width}`);
  }
  assert.ok(box.scrollWidth <= box.clientWidth + 1, `${href} scrolls sideways at ${width}`);
  console.log(
    `${href} ${width} title y=${box.title.y.toFixed(1)} delta=${box.delta?.toFixed(2) ?? "none"} lines=${box.title.lines} without mark=${box.title.linesWithoutMark} width=${box.title.width.toFixed(1)} copy=${box.copyWidth?.toFixed(1)} trail y=${box.trail.y.toFixed(1)} "${box.title.text}"`,
  );
  measured.push({
    path: new URL(href, origin).pathname,
    width,
    theme: "light",
    post: true,
    titleY: box.title.y,
    titleDelta: box.title.y - 289,
    labelY: box.trail.y,
    overflow: box.scrollWidth - box.clientWidth,
  });
  await assertToTop(page, new URL(href, origin).pathname, width);
}

const toTopPlacements = [];
const toTopGatedRoots = ["/notes", "/journal", "/admin", "/cms"];

function toTopGatedPath(path) {
  return toTopGatedRoots.some((root) => path === root || path.startsWith(`${root}/`));
}

async function assertToTop(page, path, width) {
  const box = await page.evaluate(async () => {
    const button = document.querySelector(".to-top");
    const menu = document.querySelector(".site-shell-menu-button");
    const shell = document.querySelector(".site-shell");
    const read = () => {
      if (!(button instanceof HTMLElement) || !(menu instanceof HTMLElement)) return null;
      const style = getComputedStyle(button);
      const rect = button.getBoundingClientRect();
      const menuRect = menu.getBoundingClientRect();
      const rail = button.closest(".to-top-rail");
      const railRect = rail instanceof HTMLElement ? rail.getBoundingClientRect() : null;
      return {
        opacity: Number.parseFloat(style.opacity),
        visibility: style.visibility,
        width: rect.width,
        height: rect.height,
        delta: rect.right - menuRect.right,
        insetBlockEnd: Number.parseFloat(style.insetBlockEnd),
        insetInlineEnd: Number.parseFloat(style.insetInlineEnd),
        railHeight: rail instanceof HTMLElement ? rail.clientHeight : 0,
        rightGap: railRect === null ? 0 : railRect.right - rect.right,
      };
    };
    const atTop = read();
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, root.scrollHeight);
    root.style.scrollBehavior = previous;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const atEnd = read();
    const scrollY = window.scrollY;
    const innerHeight = window.innerHeight;
    window.scrollTo(0, 0);
    return {
      present: button instanceof HTMLElement,
      last: shell?.lastElementChild?.className ?? "",
      atTop,
      atEnd,
      scrollY,
      innerHeight,
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
    };
  });
  if (toTopGatedPath(path)) {
    assert.equal(box.present, false, `${path} renders back to top at ${width}`);
    return;
  }
  assert.equal(box.present, true, `${path} is missing back to top at ${width}`);
  assert.equal(box.last, "to-top-rail", `${path} rail is not last at ${width}`);
  assert.ok(box.atTop, `${path} is missing the menu button at ${width}`);
  near(box.atTop.delta, -10.75, 0.5, `${path} to-top glyph alignment ${width}`);
  near(box.atTop.insetBlockEnd, width <= 800 ? 26.75 : 34.75, 0.5, `${path} to-top bottom ${width}`);
  near(box.atTop.insetInlineEnd, width <= 800 ? 26.75 : 34.75, 0.5, `${path} to-top inline end ${width}`);
  near(box.atTop.railHeight, box.innerHeight, 1, `${path} to-top rail height ${width}`);
  if (width <= 800) near(box.atTop.rightGap, 26.75, 0.5, `${path} to-top right gap ${width}`);
  near(box.atTop.width, 44, 0.5, `${path} to-top width ${width}`);
  near(box.atTop.height, 44, 0.5, `${path} to-top height ${width}`);
  assert.ok(
    box.atTop.visibility === "hidden" || box.atTop.opacity < 0.05,
    `${path} shows at the top at ${width} (${box.atTop.visibility} ${box.atTop.opacity})`,
  );
  assert.ok(box.scrollWidth <= box.clientWidth + 1, `${path} to-top scrolls sideways at ${width}`);
  const threshold = 2 * box.innerHeight;
  if (box.scrollY >= threshold + 48) {
    assert.equal(box.atEnd.visibility, "visible", `${path} stays hidden after two screens at ${width}`);
    assert.ok(box.atEnd.opacity >= 0.99, `${path} opacity ${box.atEnd.opacity} after two screens at ${width}`);
  } else if (box.scrollY + 1 < threshold) {
    assert.ok(
      box.atEnd.visibility === "hidden" || box.atEnd.opacity < 0.05,
      `${path} shows on a short page at ${width} (scroll ${box.scrollY} threshold ${threshold})`,
    );
  }
  console.log(
    `${path} ${width} to-top delta=${box.atTop.delta.toFixed(2)} right=${box.atTop.rightGap.toFixed(2)} bottom=${box.atTop.insetBlockEnd.toFixed(2)} rail=${box.atTop.railHeight.toFixed(0)} scroll=${box.scrollY.toFixed(0)}/${threshold} end=${box.atEnd.visibility} ${box.atEnd.opacity.toFixed(2)}`,
  );
  toTopPlacements.push({ ...box.atTop, path, width });
}

function assertToTopAppsMatch() {
  const paths = ["/", "/portfolio", "/design", "/blog"];
  for (const width of widths) {
    const rows = paths.map((entry) => {
      const row = toTopPlacements.find((item) => item.path === entry && item.width === width);
      assert.ok(row, `${entry} missing to-top placement at ${width}`);
      return row;
    });
    const home = rows[0];
    for (const row of rows.slice(1)) {
      near(row.rightGap, home.rightGap, 0.5, `${row.path} right gap vs home at ${width}`);
      near(row.insetBlockEnd, home.insetBlockEnd, 0.5, `${row.path} bottom vs home at ${width}`);
      near(row.railHeight, home.railHeight, 1, `${row.path} rail vs home at ${width}`);
      near(row.delta, home.delta, 0.5, `${row.path} glyph delta vs home at ${width}`);
    }
  }
}

function remember(path, width, theme, box) {
  measured.push({
    path,
    width,
    theme,
    barHeight: box.barHeight,
    back: box.back,
    titleY: box.title?.y ?? null,
    pink: Boolean(box.pink),
    titleDelta: box.title ? box.title.y - 289 : null,
    labelY: box.label?.y ?? null,
    ellipsis: box.ellipsis,
    middleDisplays: box.middleDisplays,
    overflow: box.scrollWidth - box.clientWidth,
  });
}

async function readContrast(page) {
  return page.evaluate(() => {
    const parsed = (color) => {
      const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (match) return [Number(match[1]), Number(match[2]), Number(match[3])];
      const srgb = color.match(/color\(srgb\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)/);
      if (!srgb) return null;
      return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255];
    };
    const luminance = (rgb) => {
      const linear = rgb.map((value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
    };
    const ratio = (foreground, background) => {
      const ink = parsed(foreground);
      const paper = parsed(background);
      if (!ink || !paper) return null;
      const [lighter, darker] = [luminance(ink), luminance(paper)].sort((left, right) => right - left);
      return (lighter + 0.05) / (darker + 0.05);
    };
    const resolveColor = (color) => {
      if (!color || parsed(color)) return color;
      const probe = document.createElement("span");
      probe.style.color = color;
      if (probe.style.color === "") return color;
      document.body.appendChild(probe);
      const resolved = getComputedStyle(probe).color;
      probe.remove();
      return resolved;
    };
    const skyNode = document.querySelector(".site-backdrop-edge[data-edge='top']");
    const sky = resolveColor(
      skyNode instanceof HTMLElement ? getComputedStyle(skyNode).getPropertyValue("--sky-bar").trim() : "",
    );
    const paper = getComputedStyle(document.body).backgroundColor;
    const back = document.querySelector(".site-shell-back");
    const mobile = window.innerWidth < 640;
    const crumb = mobile
      ? document.querySelector(".snicol-page-header__mobile-back")
      : document.querySelector(".snicol-page-header__crumbs a");
    const current = mobile
      ? document.querySelector(".snicol-page-header__mobile-back")
      : document.querySelector(".snicol-page-header__crumbs [aria-current='page']");
    const slash = document.querySelector(".snicol-page-header__crumbs > li + li");
    const backColor = back instanceof HTMLElement ? getComputedStyle(back).color : null;
    const crumbColor = crumb instanceof HTMLElement ? getComputedStyle(crumb).color : null;
    const currentColor = current instanceof HTMLElement ? getComputedStyle(current).color : null;
    const slashColor = slash instanceof HTMLElement ? getComputedStyle(slash, "::before").color : null;
    return {
      sky,
      paper,
      backColor,
      crumbColor,
      currentColor,
      slashColor,
      backRatio: backColor ? ratio(backColor, sky) : null,
      crumbRatio: crumbColor ? ratio(crumbColor, paper) : null,
      currentRatio: currentColor ? ratio(currentColor, paper) : null,
      slashRatio: slashColor ? ratio(slashColor, paper) : null,
    };
  });
}

async function assertContrast(page, path, width, theme) {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: width === 1280 ? 900 : 800 });
  const response = await page.goto(new URL(path, origin).href, { waitUntil: "networkidle" });
  assert.equal(response?.status(), 200, `${theme} ${path} ${width} returned ${response?.status()}`);
  await page.evaluate((name) => {
    document.documentElement.dataset.theme = name;
  }, theme);
  await page.evaluate(() => document.fonts.ready);
  const contrast = await readContrast(page);
  if (path !== "/") {
    if (showsBackControl(path)) {
      assert.ok(contrast.backRatio !== null && contrast.backRatio >= 3, `${theme} ${width} back contrast ${contrast.backRatio} ink ${contrast.backColor} on ${contrast.sky}`);
    } else {
      assert.equal(contrast.backRatio, null, `${theme} ${width} ${path} shows a back control`);
    }
    assert.ok(contrast.crumbRatio !== null && contrast.crumbRatio >= 4.5, `${theme} ${width} crumb contrast ${contrast.crumbRatio}`);
    if (width >= 640) {
      assert.ok(contrast.currentRatio !== null && contrast.currentRatio >= 4.5, `${theme} ${width} current crumb contrast ${contrast.currentRatio}`);
      assert.ok(contrast.slashRatio !== null && contrast.slashRatio >= 4.5, `${theme} ${width} slash contrast ${contrast.slashRatio}`);
    }
  }
  const chrome = await page.evaluate(() => {
    const title = document.querySelector("[data-snicol-page-header] h1");
    const back = document.querySelector(".site-shell-back");
    const word = document.querySelector("a.site-shell-wordmark");
    const bar = document.querySelector(".site-shell-bar");
    const mobile = window.innerWidth < 640;
    const crumb = mobile
      ? document.querySelector(".snicol-page-header__mobile-back")
      : document.querySelector(".snicol-page-header__crumbs a");
    const crumbList = mobile
      ? document.querySelector(".snicol-page-header__mobile-back")
      : document.querySelector(".snicol-page-header__crumbs");
    const backRect = back instanceof HTMLElement ? back.getBoundingClientRect() : null;
    const wordRect = word instanceof HTMLElement ? word.getBoundingClientRect() : null;
    return {
      barHeight: bar instanceof HTMLElement ? bar.getBoundingClientRect().height : null,
      titleY: title instanceof HTMLElement ? title.getBoundingClientRect().y : null,
      crumbFont: crumb instanceof HTMLElement ? Number.parseFloat(getComputedStyle(crumb).fontSize) : null,
      crumbListHeight: crumbList instanceof HTMLElement ? crumbList.getBoundingClientRect().height : null,
      back: backRect && wordRect
        ? { width: backRect.width, height: backRect.height, gap: wordRect.x - backRect.right }
        : null,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
  near(chrome.barHeight, width === 375 ? 61 : 64, 1, `${theme} ${path} bar ${width}`);
  if (chrome.titleY !== null) {
    const prior = measured.find((row) => row.path === path && row.width === width && row.theme === "light" && row.titleY !== null);
    near(chrome.titleY, prior ? prior.titleY : path === "/" ? 289 : 310, 1.25, `${theme} ${path} title y ${width}`);
  }
  assert.ok(chrome.scrollWidth <= chrome.clientWidth + 1, `${theme} ${path} overflows at ${width}`);
  if (!showsBackControl(path)) assert.equal(chrome.back, null, `${theme} ${path} shows Back`);
  else {
    assert.ok(chrome.back, `${theme} ${path} hides Back`);
    near(chrome.back.width, 44, 1, `${theme} ${path} back width`);
    near(chrome.back.height, 44, 1, `${theme} ${path} back height`);
    near(chrome.back.gap, 8, 1, `${theme} ${path} back gap`);
    if (chrome.crumbFont !== null) near(chrome.crumbFont, 14, 0.2, `${theme} ${path} crumb size`);
    if (chrome.crumbListHeight !== null && width >= 640) near(chrome.crumbListHeight, 21, 0.6, `${theme} ${path} crumb list`);
  }
  measured.push({
    path,
    width,
    theme,
    barHeight: chrome.barHeight,
    back: chrome.back,
    titleY: chrome.titleY,
    titleDelta: chrome.titleY === null ? null : chrome.titleY - 289,
    contrast,
  });
  console.log(
    `${theme} ${width} ${path} contrast back=${contrast.backRatio?.toFixed(2) ?? "none"} crumb=${contrast.crumbRatio?.toFixed(2) ?? "none"} current=${contrast.currentRatio?.toFixed(2) ?? "none"} slash=${contrast.slashRatio?.toFixed(2) ?? "none"} bar=${chrome.barHeight?.toFixed(1)} titleDelta=${chrome.titleY === null ? "none" : (chrome.titleY - 289).toFixed(2)}`,
  );
}

function ensureWritingSamples() {
  if (!process.env.DATABASE_URL) return;
  const content =
    '{"root":{"type":"root","children":[{"type":"paragraph","children":[{"type":"text","text":"FAKE DEMO.","version":1}],"direction":"ltr","format":"","indent":0,"version":1}],"direction":"ltr","format":"","indent":0,"version":1}}';
  const excerpt = "The lede sits under the title and must stay clear of the mark.";
  const rows = [
    ["notes", "fake-demo-note-mark", "Field notes from the late train home"],
    ["journal", "fake-demo-journal-mark", "A journal entry about the long walk back"],
  ];
  for (const [table, slug, title] of rows) {
    const inserted = spawnSync(
      "psql",
      [
        process.env.DATABASE_URL,
        "-v",
        "ON_ERROR_STOP=1",
        "-c",
        `INSERT INTO ${table} (title, slug, excerpt, content, date, updated_at, created_at)
         VALUES ('${title}', '${slug}', '${excerpt}', '${content}'::jsonb, now(), now(), now())
         ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, excerpt = EXCLUDED.excerpt, content = EXCLUDED.content`,
      ],
      { encoding: "utf8" },
    );
    assert.equal(inserted.status, 0, `${table} sample insert failed: ${inserted.stderr}`);
  }
}

function boxesOverlap(left, right) {
  if (!left || !right) return false;
  return left.x < right.right && left.right > right.x && left.y < right.bottom && left.bottom > right.y;
}

async function measureMarkFit(page, path, width) {
  await page.setViewportSize({ width, height: width >= 800 ? 900 : 800 });
  const response = await page.goto(new URL(path, origin).href, { waitUntil: "networkidle" });
  assert.equal(response?.status(), 200, `${path} ${width} returned ${response?.status()}`);
  await page.evaluate(() => document.fonts.ready);
  const box = await page.evaluate(() => {
    const title = document.querySelector("h1");
    const mark = title?.querySelector(".snicol-page-header__leading") ?? null;
    const lede = document.querySelector(".lede, .post-hero-summary");
    const textLines = (root) => {
      if (!(root instanceof HTMLElement)) return 0;
      const range = document.createRange();
      const tops = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.textContent?.trim()) continue;
        if (node.parentElement?.closest(".snicol-page-header__leading")) continue;
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
          if (!tops.some((top) => Math.abs(top - rect.top) < 2)) tops.push(rect.top);
        }
      }
      return tops.length;
    };
    const read = (element) => {
      if (!(element instanceof HTMLElement)) return null;
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    const lines = title instanceof HTMLElement ? textLines(title) : 0;
    const lineHeight = title instanceof HTMLElement ? getComputedStyle(title).lineHeight : null;
    let plainLines = null;
    let plainLineHeight = null;
    if (title instanceof HTMLElement && mark instanceof HTMLElement) {
      mark.style.display = "none";
      plainLines = textLines(title);
      plainLineHeight = getComputedStyle(title).lineHeight;
      mark.style.display = "";
    }
    return {
      lines,
      plainLines,
      lineHeight,
      plainLineHeight,
      position: mark instanceof HTMLElement ? getComputedStyle(mark).position : null,
      mark: read(mark),
      lede: read(lede),
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      title: title instanceof HTMLElement ? (title.innerText ?? "").replace(/\s+/g, " ").trim() : "",
    };
  });
  assert.equal(box.position, "static", `${path} ${width} mark is ${box.position}`);
  assert.ok(box.mark, `${path} ${width} is missing the mark`);
  assert.equal(boxesOverlap(box.mark, box.lede), false, `${path} ${width} mark overlaps the lede ${JSON.stringify({ mark: box.mark, lede: box.lede })}`);
  assert.ok(box.scrollWidth <= box.clientWidth + 1, `${path} ${width} scrolls sideways ${box.scrollWidth}/${box.clientWidth}`);
  if (box.plainLines !== null) {
    assert.ok(box.lines === box.plainLines || box.lines === box.plainLines + 1, `${path} ${width} lines ${box.lines} vs main ${box.plainLines}`);
  }
  if (box.lineHeight && box.plainLineHeight) {
    near(Number.parseFloat(box.lineHeight), Number.parseFloat(box.plainLineHeight), 0.5, `${path} ${width} title line height`);
  }
  console.log(
    `${path} ${width} lines=${box.lines} main=${box.plainLines} scroll=${box.scrollWidth}/${box.clientWidth} mark=${box.mark.x.toFixed(1)},${box.mark.y.toFixed(1)} ${box.mark.width.toFixed(1)}x${box.mark.height.toFixed(1)} lede=${box.lede ? `${box.lede.x.toFixed(1)},${box.lede.y.toFixed(1)} ${box.lede.width.toFixed(1)}x${box.lede.height.toFixed(1)}` : "none"} "${box.title}"`,
  );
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
  assertToTopAppsMatch();
  for (const width of widths) {
    await measure(page, "/portfolio/clabsi", width);
  }
  const gated = pageHeaderRoutes.filter(
    (route) => route.access === "gated" && (route.path.split("/").length <= 2 || route.path === "/account/security"),
  );
  for (const path of ["/notes", "/journal", "/admin", "/account/security"]) {
    assert.equal(
      gated.some((route) => route.path === path),
      true,
      `${path} must be measured with a session cookie`,
    );
  }
  await page.context().addCookies([
    { name: "snicol_session", value: await sessionToken(), url: origin, httpOnly: true, sameSite: "Lax" },
  ]);
  for (const route of gated) {
    for (const width of widths) {
      await measure(page, route.path, width);
    }
  }
  ensureWritingSamples();
  assertSharedTitleDelta();
  for (const width of widths) {
    await measurePost(page, width);
    await measurePost(page, width, "/notes");
    await measurePost(page, width, "/journal");
  }
  const markPaths = ["/portfolio/clabsi"];
  for (const indexPath of ["/blog", "/notes", "/journal"]) {
    await page.goto(new URL(indexPath, origin).href, { waitUntil: "networkidle" });
    const row = page.locator("a.post-row").first();
    assert.equal(await row.count(), 1, `${indexPath} has no entry for the mark check`);
    const href = await row.getAttribute("href");
    markPaths.push(new URL(href, origin).pathname);
  }
  for (const path of markPaths) {
    for (const width of [320, 360, 375, 1280]) {
      await measureMarkFit(page, path, width);
    }
  }
  for (const theme of ["light", "dark"]) {
    for (const width of widths) {
      for (const path of ["/", "/about", "/cli", "/portfolio/clabsi"]) {
        await assertContrast(page, path, width, theme);
      }
    }
  }
} finally {
  console.log(`measured ${JSON.stringify(measured)}`);
  await browser.close();
  cleanupCreatedEnv();
}

console.log("check:headers passed");
