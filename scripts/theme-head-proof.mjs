// Head bootstrap proof. One insertion, no theme flash, arrival still on the first frame.
//   PROOF_ORIGIN=http://127.0.0.1:3112 node scripts/theme-head-proof.mjs
// Chromium and WebKit. No fixed sleeps.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const origin = process.env.PROOF_ORIGIN ?? "http://127.0.0.1:3112";
const engineFilter = process.env.PROOF_ENGINE;
const report = [];

const LIGHT = "rgb(251, 250, 247)";
const DARK = "rgb(18, 21, 28)";

const PROBE = `(() => {
  const snap = (reason) => {
    const root = document.documentElement;
    let bg = "";
    try { bg = getComputedStyle(root).backgroundColor; } catch (e) {}
    const word = document.querySelector("a.site-shell-wordmark");
    (window.__paint = window.__paint || []).push({
      reason,
      theme: root.getAttribute("data-theme"),
      dir: root.getAttribute("data-nav-dir"),
      bg,
      x: word ? Math.round(word.getBoundingClientRect().x * 10) / 10 : null,
    });
  };
  let n = 0;
  const tick = () => {
    snap("raf");
    if (++n < 6) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  addEventListener("pageshow", (event) => {
    requestAnimationFrame(() => snap(event.persisted ? "bfcache" : "show"));
  });
})();`;

function rgb(value) {
  const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value || "");
  if (!match) return value || "";
  return `rgb(${match[1]}, ${match[2]}, ${match[3]})`;
}

function note(row) {
  report.push(row);
  console.log(row.label, JSON.stringify(row.summary ?? {}));
}

async function open(browser, { theme, colorScheme }) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    colorScheme,
    reducedMotion: "no-preference",
  });
  await context.addInitScript((stored) => {
    try { localStorage.setItem("snicol-design-theme", stored); } catch (e) {}
  }, theme);
  await context.addInitScript(PROBE);
  return { context, page: await context.newPage() };
}

async function firstOpaque(page) {
  await page.waitForFunction(() => {
    const paints = window.__paint || [];
    return paints.some((sample) => sample.bg && sample.bg !== "rgba(0, 0, 0, 0)" && sample.bg !== "transparent");
  }, null, { timeout: 8000 });
  return page.evaluate(() => window.__paint);
}

function expectTheme(paints, theme, background, label) {
  assert.ok(paints?.length, `${label}: no samples`);
  const wrong = paints.filter((sample) => sample.theme && sample.theme !== theme);
  assert.deepEqual(wrong, [], `${label}: a frame had the other theme ${JSON.stringify(paints.slice(0, 4))}`);
  const opaque = paints.find((sample) => rgb(sample.bg) === background);
  assert.ok(opaque, `${label}: no frame painted ${background} ${JSON.stringify(paints.slice(0, 4))}`);
  assert.equal(opaque.theme, theme, `${label}: painted frame theme`);
  const first = paints[0];
  assert.equal(first.theme, theme, `${label}: first sample theme ${first.theme}`);
}

async function countScript(url) {
  const response = await fetch(url, { redirect: "manual" });
  const text = await response.text();
  const headEnd = text.indexOf("</head>");
  const at = text.indexOf("snicol-nav");
  return {
    status: response.status,
    copies: text.split("snicol-nav").length - 1,
    inHead: at !== -1 && (headEnd === -1 || at < headEnd),
    cache: response.headers.get("cache-control") ?? "",
  };
}

const engines = Object.entries({ chromium, webkit }).filter(([name]) => !engineFilter || name === engineFilter);

for (const [engineName, engine] of engines) {
  const browser = await engine.launch();
  try {
    for (const [stored, scheme, background] of [
      ["dark", "light", DARK],
      ["light", "dark", LIGHT],
    ]) {
      const tag = (text) => `${engineName} stored ${stored} os ${scheme} ${text}`;
      const { context, page } = await open(browser, { theme: stored, colorScheme: scheme });
      try {
        await page.goto(`${origin}/`);
        const cold = await firstOpaque(page);
        expectTheme(cold, stored, background, tag("cold"));
        note({ kind: "no-flash", label: tag("cold"), summary: { first: cold[0], opaque: cold.find((sample) => rgb(sample.bg) === background) } });

        await page.reload();
        const reloaded = await firstOpaque(page);
        expectTheme(reloaded, stored, background, tag("reload"));
        note({ kind: "no-flash", label: tag("reload"), summary: { first: reloaded[0] } });

        await page.goto(`${origin}/about`);
        await page.waitForURL((url) => url.pathname === "/about");
        await page.goBack();
        await page.waitForURL((url) => url.pathname === "/");
        const restored = await firstOpaque(page);
        expectTheme(restored, stored, background, tag("back"));
        note({ kind: "no-flash", label: tag("back"), summary: { first: restored[0], persisted: restored.some((sample) => sample.reason === "bfcache") } });

        await page.goto(`${origin}/about`);
        await page.waitForFunction((value) => document.documentElement.getAttribute("data-theme") === value, stored);
        const bfcache = await page.evaluate(() => {
          const theme = document.documentElement.getAttribute("data-theme");
          sessionStorage.setItem("snicol-nav", `h.${Date.now()}`);
          window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
          return {
            theme,
            after: document.documentElement.getAttribute("data-theme"),
            dir: document.documentElement.getAttribute("data-nav-dir"),
          };
        });
        assert.equal(bfcache.after, bfcache.theme, tag("persisted keeps the theme"));
        assert.equal(bfcache.dir, "from-home", tag("persisted arrival"));
        note({ kind: "no-flash", label: tag("persisted"), summary: bfcache });
      } finally {
        await context.close();
      }
    }

    const { context, page } = await open(browser, { theme: "dark", colorScheme: "light" });
    try {
      const home = await countScript(`${origin}/`);
      assert.equal(home.copies, 1, `${engineName} home copies ${home.copies}`);
      assert.equal(home.inHead, true, `${engineName} home script is in head`);
      const login = await countScript(`${origin}/login`);
      assert.equal(login.status, 200, `${engineName} login ${login.status}`);
      assert.equal(login.copies, 1, `${engineName} login copies ${login.copies}`);
      assert.equal(login.inHead, true, `${engineName} login script is in head`);
      const missing = await countScript(`${origin}/blog/not-a-real-post`);
      assert.equal(missing.copies, 1, `${engineName} dynamic blog copies ${missing.copies} status ${missing.status}`);
      note({ kind: "once", label: `${engineName} script once`, summary: { home, login, missing } });

      await page.goto(`${origin}/design`);
      await page.waitForFunction(() => !!document.querySelector("a.site-shell-wordmark"));
      const before = await page.evaluate(() => document.querySelector("a.site-shell-wordmark").getBoundingClientRect().x);
      await page.getByRole("link", { name: "Open the motion page" }).click();
      await page.waitForURL((url) => url.pathname === "/design/motion");
      await page.waitForFunction(() => !!document.getElementById("motion-title"));
      const soft = await page.evaluate(() => ({
        x: document.querySelector("a.site-shell-wordmark").getBoundingClientRect().x,
        dir: document.documentElement.getAttribute("data-nav-dir"),
        stamp: sessionStorage.getItem("snicol-nav"),
      }));
      assert.equal(soft.dir, null, `${engineName} soft nav set a direction`);
      assert.ok(Math.abs(soft.x - before) < 1, `${engineName} soft nav moved the wordmark`);
      assert.match(soft.stamp ?? "", /^s\./, `${engineName} soft nav did not stamp`);
      await page.locator("a.site-shell-wordmark").click();
      await page.waitForURL((url) => url.pathname === "/");
      await page.waitForFunction(() => (window.__paint || []).some((sample) => sample.x != null));
      const arrived = await page.evaluate(() => {
        const paints = window.__paint || [];
        return paints.find((sample) => sample.x != null) ?? null;
      });
      assert.equal(arrived?.dir, "to-home", `${engineName} home arrival dir ${arrived?.dir}`);
      assert.ok(Math.abs((arrived?.x ?? 0) - 68) <= 1, `${engineName} first frame x ${arrived?.x}`);
      note({ kind: "soft", label: `${engineName} soft then home`, summary: { soft, arrived } });
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

if (process.env.PROOF_REPORT) writeFileSync(process.env.PROOF_REPORT, JSON.stringify({ origin, cases: report }, null, 2));
console.log("theme-head proof: all checks passed");
