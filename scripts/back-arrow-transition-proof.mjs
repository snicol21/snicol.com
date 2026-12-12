// Row 189 proof. Run against the local gateway (all four apps behind scripts/proxy.mjs):
//   PROOF_ORIGIN=http://127.0.0.1:3002 node scripts/back-arrow-transition-proof.mjs
// Chromium and WebKit at 375 and 1280, plus a reduced-motion pass.
// The Test workflow does not run this file. `pnpm test` runs the static pins.
// A full pass needs the four-app gateway. PROOF_ENGINE=chromium or webkit runs one engine.
// PROOF_REPORT=/path/report.json writes the measurements when the pass finishes.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const origin = process.env.PROOF_ORIGIN ?? "http://127.0.0.1:3002";
const SHIFT = 52; // back width 44 + brand gap 8 (--snicol-space-2)
const NAMES = ["site-back", "site-wordmark", "site-nav"];
const engineFilter = process.env.PROOF_ENGINE;
const report = [];

const RECORDER = `(() => {
  window.__vt = { hasVT: false, revealed: false, settled: false, frames: [], anims: [] };
  window.__cls = 0;
  window.__markDx = 0;
  window.__markDy = 0;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        window.__cls += entry.value;
        for (const source of entry.sources || []) {
          const node = source.node;
          const mark = !!node && typeof node.closest === "function" && !!node.closest(".site-shell-wordmark, .site-shell-back, .to-top, .to-top-rail");
          if (!mark) continue;
          const previous = source.previousRect;
          const current = source.currentRect;
          if (!previous || !current) continue;
          window.__markDx = Math.max(window.__markDx, Math.abs(current.x - previous.x));
          window.__markDy = Math.max(window.__markDy, Math.abs(current.y - previous.y));
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {}
  window.addEventListener("pagereveal", (event) => {
    const vt = event.viewTransition;
    window.__vt.hasVT = !!vt;
    window.__vt.revealed = true;
    if (!vt) {
      window.__vt.settled = true;
      return;
    }
    const sample = () => {
      const row = {};
      for (const name of ${JSON.stringify(NAMES)}) {
        const group = getComputedStyle(document.documentElement, "::view-transition-group(" + name + ")");
        row[name] = { t: group.transform, w: group.width };
      }
      window.__vt.frames.push(row);
      if (!window.__vt.settled) requestAnimationFrame(sample);
    };
    vt.ready.then(() => {
      window.__vt.anims = document.getAnimations().filter((animation) => animation.effect && animation.effect.pseudoElement).map((animation) => ({
        pe: animation.effect.pseudoElement,
        name: animation.animationName || "",
        dur: animation.effect.getComputedTiming().duration,
        ease: animation.effect.getTiming().easing,
        props: [...new Set(animation.effect.getKeyframes().flatMap((frame) => Object.keys(frame)))].filter((key) => !["offset", "easing", "composite", "computedOffset"].includes(key)),
      }));
      sample();
    }).catch(() => {});
    vt.finished.finally(() => {
      window.__vt.settled = true;
    });
    requestAnimationFrame(sample);
  });
})();`;

function note(row) {
  report.push(row);
  console.log(row.label);
}

async function open(browser, { width, reduced }) {
  const ctx = await browser.newContext({
    viewport: { width, height: 812 },
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await ctx.addInitScript(RECORDER);
  return { ctx, page: await ctx.newPage() };
}

async function ready(page) {
  await page.waitForFunction(
    () => window.__vt?.revealed === true && !!document.querySelector(".site-shell-wordmark"),
    null,
    { timeout: 15000 },
  );
}

async function clickLink(page, href) {
  if (href === "/") {
    await page.locator("a.site-shell-wordmark").click();
    return;
  }
  const nav = page.locator(`nav.site-shell-nav a[href="${href}"]`);
  if ((await nav.count()) > 0 && (await nav.first().isVisible())) {
    await nav.first().click();
    return;
  }
  const footer = page.locator(`footer a[href="${href}"]`);
  if ((await footer.count()) > 0 && (await footer.first().isVisible())) {
    await footer.first().click();
    return;
  }
  // Phone width hides the nav. Open the menu, then use that link. Skip prerendered cards.
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator(`.site-shell-menu a[href="${href}"]`).click();
}

async function go(page, href) {
  const arrived = page.waitForURL((url) => url.pathname === href);
  await clickLink(page, href);
  await arrived;
  await page.waitForLoadState("load");
  await page.waitForFunction(() => window.__vt?.settled === true, null, { timeout: 15000 });
  const out = await page.evaluate(() => ({
    vt: window.__vt,
    cls: window.__cls,
    markDx: window.__markDx,
    markDy: window.__markDy,
  }));
  // The glide is a snapshot. The live wordmark, Back control, and back-to-top rail stay put.
  assert.ok(out.markDx < 1 && out.markDy < 1, `${href}: wordmark or Back moved x ${out.markDx} y ${out.markDy}`);
  return out;
}

function translation(transform) {
  if (!transform || transform === "none") return null;
  const match = /matrix(?:3d)?\(([^)]+)\)/.exec(transform);
  if (!match) return null;
  const parts = match[1].split(",").map((part) => Number(part.trim()));
  const point = transform.startsWith("matrix3d") ? [parts[12], parts[13]] : [parts[4], parts[5]];
  return point.every((value) => Number.isFinite(value)) ? point : null;
}

function moving(vt, name) {
  const points = [];
  for (const frame of vt.frames) {
    const point = translation(frame[name].t);
    if (!point) continue;
    const [x, y] = point;
    if (points.every(([px, py]) => Math.hypot(px - x, py - y) >= 1.25)) points.push(point);
  }
  return points.length;
}

const custom = (vt) => vt.anims.filter((animation) => animation.name.startsWith("snicol-") && /site-(back|wordmark|nav)/.test(animation.pe));
const group = (vt, name) => vt.anims.find((animation) => animation.pe === `::view-transition-group(${name})`);

function expectBoundary(vt, direction, label, width) {
  assert.equal(vt.hasVT, true, `${label}: a view transition runs`);
  assert.ok(travel(vt, "site-wordmark") >= 10, `${label}: wordmark travel ${travel(vt, "site-wordmark").toFixed(1)}px`);
  assert.ok(moving(vt, "site-wordmark") >= 2, `${label}: wordmark glides (${moving(vt, "site-wordmark")} positions)`);
  assert.equal(group(vt, "site-wordmark")?.dur, 250, `${label}: wordmark 250 ms (--snicol-duration-enter)`);
  if (width >= 1280) {
    assert.ok(travel(vt, "site-nav") >= 10, `${label}: nav travel ${travel(vt, "site-nav").toFixed(1)}px`);
    assert.equal(group(vt, "site-nav")?.dur, 250, `${label}: nav 250 ms`);
  }
  const names = custom(vt).map((animation) => animation.name);
  assert.deepEqual(names, [direction === "in" ? "snicol-back-in" : "snicol-back-out"], `${label}: only the back arrow has a custom animation`);
  for (const animation of custom(vt)) {
    assert.deepEqual([...animation.props].sort(), ["opacity", "transform"], `${label}: ${animation.name} animates opacity and transform only`);
    assert.equal(animation.dur, 250, `${label}: ${animation.name} 250 ms`);
  }
  const widths = vt.frames.map((frame) => Number.parseFloat(frame["site-wordmark"].w)).filter(Number.isFinite);
  const range = widths.length ? Math.max(...widths) - Math.min(...widths) : Infinity;
  // Chromium holds the group width. WebKit's own group animation wobbles it by about 2px.
  assert.ok(range < 3, `${label}: wordmark group width range ${range}`);
}

function travel(vt, name) {
  const points = [];
  for (const frame of vt.frames) {
    const point = translation(frame[name].t);
    if (point) points.push(point);
  }
  let max = 0;
  for (const [ax, ay] of points) {
    for (const [bx, by] of points) max = Math.max(max, Math.hypot(ax - bx, ay - by));
  }
  return max;
}

function expectNoMotion(vt, label) {
  assert.equal(vt.hasVT, true, `${label}: the page fade still runs`);
  assert.deepEqual(custom(vt), [], `${label}: no back arrow animation`);
  assert.ok(travel(vt, "site-wordmark") < 2, `${label}: wordmark travel ${travel(vt, "site-wordmark").toFixed(2)}px`);
  assert.ok(travel(vt, "site-nav") < 12, `${label}: nav travel ${travel(vt, "site-nav").toFixed(2)}px`);
}

async function geometry(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return [box.x, box.y, box.width, box.height].map((value) => Math.round(value * 100) / 100);
    };
    const hit = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const box = element.getBoundingClientRect();
      const centerX = box.x + box.width / 2;
      const centerY = box.y + box.height / 2;
      return [[centerX, centerY - 21], [centerX, centerY + 21], [centerX, centerY]].every(([x, y]) => {
        const target = document.elementFromPoint(x, y);
        return !!target && (target === element || element.contains(target));
      });
    };
    const names = {};
    for (const element of document.querySelectorAll(".site-shell-back, .site-shell-wordmark, .site-shell-nav")) {
      const name = getComputedStyle(element).viewTransitionName;
      names[name] = (names[name] ?? 0) + 1;
    }
    return {
      back: rect(".site-shell-back"),
      word: rect(".site-shell-wordmark"),
      menu: rect(".site-shell-menu-button"),
      hitBack: hit(".site-shell-back"),
      hitWord: hit(".site-shell-wordmark"),
      hitMenu: hit(".site-shell-menu-button"),
      names,
    };
  });
}

async function expectThemeRootOnly(page, label) {
  const result = await page.evaluate(async () => {
    const groups = new Set();
    const pseudos = new Set();
    const original = document.startViewTransition.bind(document);
    let transition = null;
    document.startViewTransition = (callback) => {
      transition = original(callback);
      const sample = () => {
        for (const animation of document.getAnimations()) {
          const pseudo = animation.effect?.pseudoElement ?? "";
          if (!pseudo) continue;
          pseudos.add(pseudo);
          const match = /::view-transition-group\((.+)\)/.exec(pseudo);
          if (match) groups.add(match[1]);
        }
      };
      transition.ready.then(() => {
        sample();
        const loop = () => {
          sample();
          if (document.documentElement.hasAttribute("data-theme-switch")) requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      }).catch(() => {});
      return transition;
    };
    const before = document.documentElement.getAttribute("data-theme");
    document.querySelector(".site-shell-theme-toggle").click();
    if (!transition) return { started: false, groups: [], pseudos: [], before, theme: before };
    await transition.finished;
    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
    return {
      started: true,
      groups: [...groups],
      pseudos: [...pseudos],
      before,
      theme: document.documentElement.getAttribute("data-theme"),
      switching: document.documentElement.hasAttribute("data-theme-switch"),
    };
  });
  assert.equal(result.started, true, `${label}: theme toggle starts a view transition`);
  assert.deepEqual(result.groups, ["root"], `${label}: theme groups are root only (${result.groups.join(", ")})`);
  assert.deepEqual(
    result.pseudos.filter((pseudo) => /site-(back|wordmark|nav)/.test(pseudo)),
    [],
    `${label}: no shell pseudos during the theme switch`,
  );
  assert.equal(result.switching, false, `${label}: data-theme-switch clears`);
  assert.notEqual(result.theme, result.before, `${label}: theme attribute changes`);
  note({ kind: "theme", label, groups: result.groups, theme: result.theme });
}

const engines = Object.entries({ chromium, webkit }).filter(([name]) => !engineFilter || name === engineFilter);
if (engines.length === 0) throw new Error(`PROOF_ENGINE ${engineFilter} is not chromium or webkit`);

for (const [engineName, engine] of engines) {
  const browser = await engine.launch();
  for (const width of [375, 1280]) {
    const tag = (text) => `${engineName} ${width} ${text}`;
    for (const href of ["/about", "/portfolio", "/design", "/blog"]) {
      const { ctx, page } = await open(browser, { width });
      await page.goto(`${origin}/`);
      await ready(page);
      const out = await go(page, href);
      expectBoundary(out.vt, "in", tag(`/ to ${href}`), width);
      if (href === "/about") assert.ok(out.cls < 0.001, tag(`/ to ${href}: CLS ${out.cls}`));
      const box = await geometry(page);
      assert.deepEqual([box.back[2], box.back[3]], [44, 44], tag("back is 44 by 44 after the hop"));
      assert.equal(box.word[0] - box.back[0], SHIFT, tag(`wordmark rests 52 px right of the back arrow (${box.word[0] - box.back[0]})`));
      assert.deepEqual([box.hitBack, box.hitWord, box.hitMenu], [true, true, true], tag("hit areas after the hop"));
      assert.deepEqual(box.names, { "site-back": 1, "site-wordmark": 1, "site-nav": 1 }, tag("one of each view-transition name"));
      note({
        kind: "boundary-in",
        label: tag(`/ to ${href}`),
        cls: out.cls,
        wordmarkPositions: moving(out.vt, "site-wordmark"),
        navPositions: moving(out.vt, "site-nav"),
        back: box.back,
        word: box.word,
      });
      await ctx.close();
    }
    for (const from of ["/about", "/portfolio", "/blog"]) {
      const { ctx, page } = await open(browser, { width });
      await page.goto(origin + from);
      await ready(page);
      const out = await go(page, "/");
      expectBoundary(out.vt, "out", tag(`${from} to / (wordmark)`), width);
      note({ kind: "boundary-out", label: tag(`${from} to / (wordmark)`), wordmarkPositions: moving(out.vt, "site-wordmark") });
      await ctx.close();
    }
    {
      const { ctx, page } = await open(browser, { width });
      await page.goto(`${origin}/`);
      await ready(page);
      await go(page, "/about");
      const arrived = page.waitForURL((url) => url.pathname === "/");
      await page.click(".site-shell-back");
      await arrived;
      await page.waitForLoadState("load");
      await page.waitForFunction(() => window.__vt?.settled === true, null, { timeout: 15000 });
      const vt = await page.evaluate(() => window.__vt);
      expectBoundary(vt, "out", tag("/about to / (Back arrow)"), width);
      note({ kind: "back-arrow", label: tag("/about to / (Back arrow)"), wordmarkPositions: moving(vt, "site-wordmark") });
      await ctx.close();
    }
    for (const [from, to] of [
      ["/about", "/resume"],
      ["/about", "/portfolio"],
      ["/portfolio", "/design"],
      ["/blog", "/portfolio"],
      ["/design", "/blog"],
    ]) {
      const { ctx, page } = await open(browser, { width });
      await page.goto(origin + from);
      await ready(page);
      const out = await go(page, to);
      expectNoMotion(out.vt, tag(`${from} to ${to}`));
      note({
        kind: "still",
        label: tag(`${from} to ${to}`),
        wordmarkPositions: moving(out.vt, "site-wordmark"),
        navPositions: moving(out.vt, "site-nav"),
      });
      await ctx.close();
    }
    {
      const { ctx, page } = await open(browser, { width });
      await page.goto(`${origin}/portfolio`);
      await ready(page);
      await page.evaluate(() => {
        window.__still = 1;
        document.querySelector("a.work-card").click();
      });
      await page.waitForFunction(() => location.pathname.startsWith("/portfolio/") && !!document.querySelector(".site-shell-wordmark"));
      await page.evaluate(() => new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }));
      assert.equal(await page.evaluate(() => window.__still), 1, tag("client navigation keeps the document"));
      assert.equal(
        await page.evaluate(() => document.getAnimations().filter((animation) => /site-(back|wordmark|nav)/.test(animation.effect?.pseudoElement ?? "")).length),
        0,
        tag("no shell animation on a client hop"),
      );
      note({ kind: "client", label: tag("portfolio next/link"), pathname: await page.evaluate(() => location.pathname) });
      await ctx.close();
    }
    for (const path of ["/", "/about", "/portfolio/kindoo"]) {
      const { ctx, page } = await open(browser, { width });
      await page.goto(origin + path);
      await page.waitForFunction(() => window.__vt?.revealed === true, null, { timeout: 15000 });
      assert.equal(await page.evaluate(() => window.__vt.hasVT), false, tag(`cold load ${path}`));
      await page.reload();
      await page.waitForFunction(() => window.__vt?.revealed === true, null, { timeout: 15000 });
      assert.equal(await page.evaluate(() => window.__vt.hasVT), false, tag(`reload ${path}`));
      note({ kind: "cold", label: tag(`cold and reload ${path}`) });
      await ctx.close();
    }
    for (const [from, to] of [["/", "/about"], ["/about", "/"], ["/portfolio", "/"], ["/", "/design"]]) {
      const { ctx, page } = await open(browser, { width, reduced: true });
      await page.goto(origin + from);
      await ready(page);
      const out = await go(page, to);
      assert.equal(out.vt.hasVT, false, tag(`reduced ${from} to ${to}`));
      assert.equal(out.vt.anims.length, 0, tag(`reduced ${from} to ${to}: no animations`));
      note({ kind: "reduced", label: tag(`reduced ${from} to ${to}`) });
      await ctx.close();
    }
    {
      const { ctx, page } = await open(browser, { width });
      await page.goto(`${origin}/about`);
      await ready(page);
      await expectThemeRootOnly(page, tag("theme toggle on /about"));
      await ctx.close();
    }
  }
  await browser.close();
}

if (process.env.PROOF_REPORT) writeFileSync(process.env.PROOF_REPORT, JSON.stringify({ origin, cases: report }, null, 2));
console.log("back-arrow-transition proof: all checks passed");
