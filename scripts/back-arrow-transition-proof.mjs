// Row 192 proof. Run against the local gateway (all four apps behind scripts/proxy.mjs):
//   PROOF_ORIGIN=http://127.0.0.1:3002 node scripts/back-arrow-transition-proof.mjs
// Chromium and WebKit, 375 and 1280, light and dark. No fixed sleeps: waits watch
// data-nav-dir, animation play state, and computed style.
// The Test workflow does not run this file. pnpm test runs the static pins.
// PROOF_ENGINE=chromium or webkit runs one engine.
// PROOF_WIDTH=375 or 1280 runs one width.
// PROOF_ROW=194 runs only the browser-Back and header-Back cases at 375.
// PROOF_REPORT=/path/report.json writes the measurements when the pass finishes.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const origin = process.env.PROOF_ORIGIN ?? "http://127.0.0.1:3002";
const engineFilter = process.env.PROOF_ENGINE;
const report = [];

const HOME_X = { 375: 16, 1280: 104 };
const SUB_X = { 375: 68, 1280: 156 };

const SAMPLER = `(() => {
  try { sessionStorage.setItem("snicol-wordmark-seen", "1"); } catch {}
  window.__nav = { samples: [], cls: 0, shellCls: 0, pseudos: [], t0: performance.now() };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        window.__nav.cls += entry.value;
        const shell = (entry.sources || []).some((source) => {
          const node = source.node;
          return !!node && typeof node.closest === "function" && !!node.closest(".site-shell-bar, .site-shell-wordmark, .site-shell-back, .site-shell-nav, .to-top, .to-back");
        });
        if (shell) window.__nav.shellCls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {}
  let n = 0;
  let frame = 0;
  const sample = () => {
    const word = document.querySelector(".site-shell-wordmark");
    const root = document.documentElement;
    if (word) {
      const back = document.querySelector(".site-shell-back");
      const nav = document.querySelector(".site-shell-nav");
      const brand = document.querySelector(".site-shell-brand");
      const ghost = brand ? getComputedStyle(brand, "::before").opacity : null;
      window.__nav.samples.push({
        t: Math.round(performance.now() - window.__nav.t0),
        x: Math.round(word.getBoundingClientRect().x * 10) / 10,
        back: back ? Math.round(Number.parseFloat(getComputedStyle(back).opacity) * 100) / 100 : null,
        navX: nav && getComputedStyle(nav).display !== "none" ? Math.round(nav.getBoundingClientRect().x * 10) / 10 : null,
        navT: nav && getComputedStyle(nav).display !== "none" ? getComputedStyle(nav).transform : null,
        ghost: ghost === null ? null : Math.round(Number.parseFloat(ghost) * 100) / 100,
        dir: root.getAttribute("data-nav-dir") || "",
        go: root.hasAttribute("data-nav-go"),
      });
    }
    for (const animation of document.getAnimations()) {
      const pseudo = animation.effect && animation.effect.pseudoElement;
      if (pseudo && /site-(back|wordmark|nav)/.test(pseudo) && !window.__nav.pseudos.includes(pseudo)) {
        window.__nav.pseudos.push(pseudo);
      }
    }
    if (++n < 100) frame = requestAnimationFrame(sample);
  };
  addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    cancelAnimationFrame(frame);
    n = 0;
    window.__nav.samples = [];
    window.__nav.pseudos = [];
    window.__nav.cls = 0;
    window.__nav.shellCls = 0;
    window.__nav.t0 = performance.now();
    frame = requestAnimationFrame(sample);
  });
  frame = requestAnimationFrame(sample);
})();`;

function near(actual, expected, tolerance, label) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected} ± ${tolerance}, got ${actual}`);
}

async function open(browser, { width, theme, reduced }) {
  const context = await browser.newContext({
    viewport: { width, height: 812 },
    colorScheme: theme,
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await context.addInitScript(SAMPLER);
  const page = await context.newPage();
  return { context, page };
}

async function readNav(page) {
  return page.evaluate(() => ({
    samples: window.__nav?.samples ?? [],
    cls: window.__nav?.cls ?? 0,
    shellCls: window.__nav?.shellCls ?? 0,
    pseudos: window.__nav?.pseudos ?? [],
    dir: document.documentElement.getAttribute("data-nav-dir"),
  }));
}

async function waitArrival(page, dir) {
  await page.waitForFunction(
    (expected) => {
      const nav = window.__nav;
      const word = document.querySelector(".site-shell-wordmark");
      if (!nav || !word || nav.samples.length < 2) return false;
      const glides = word.getAnimations().filter((animation) => String(animation.animationName).startsWith("snicol-glide"));
      if (expected) {
        if (!nav.samples.some((sample) => sample.dir === expected)) return false;
        if (glides.some((animation) => animation.playState === "running" || animation.playState === "paused")) return false;
        return nav.samples[nav.samples.length - 1].t >= 240;
      }
      return nav.samples.every((sample) => sample.dir === "") && nav.samples[nav.samples.length - 1].t >= 80;
    },
    dir,
    { timeout: 8000 },
  );
  return readNav(page);
}

function summary(samples) {
  if (!samples.length) return { n: 0 };
  const xs = samples.map((sample) => sample.x);
  return {
    n: samples.length,
    first: samples[0],
    last: samples[samples.length - 1],
    moved: Math.round((Math.max(...xs) - Math.min(...xs)) * 10) / 10,
    dirs: [...new Set(samples.map((sample) => sample.dir))].join("|"),
  };
}

function expectGlide(nav, direction, width, label) {
  const samples = nav.samples;
  assert.ok(samples.length >= 2, `${label}: no samples`);
  const start = direction === "from-home" ? HOME_X[width] : SUB_X[width];
  const end = direction === "from-home" ? SUB_X[width] : HOME_X[width];
  const first = samples[0];
  const last = samples[samples.length - 1];
  const xs = samples.map((sample) => sample.x);
  const moved = Math.max(...xs) - Math.min(...xs);
  const head = JSON.stringify(samples.slice(0, 3));
  assert.equal(first.dir, direction, `${label}: first dir ${first.dir} ${head}`);
  near(first.x, start, 1, `${label}: first frame x ${head}`);
  assert.ok(Math.abs(first.x - start) + 0.5 < Math.abs(first.x - end), `${label}: first frame was the resting position ${head}`);
  near(last.x, end, 1, `${label}: resting x`);
  near(moved, 52, 1, `${label}: travel`);
  assert.deepEqual(nav.pseudos, [], `${label}: shell view-transition pseudos ${nav.pseudos.join(",")}`);
  if (direction === "from-home") {
    const backs = samples.filter((sample) => sample.dir === "from-home" && sample.back !== null);
    assert.ok(backs.length > 0, `${label}: no Back samples`);
    assert.ok(backs[0].back <= 0.05, `${label}: Back started at ${backs[0].back}`);
    assert.ok(backs.some((sample) => sample.back >= 0.95), `${label}: Back did not fade in`);
  } else {
    const ghosts = samples.filter((sample) => sample.dir === "to-home");
    assert.ok(ghosts.length > 0, `${label}: no to-home samples`);
    assert.ok(ghosts[0].ghost >= 0.9, `${label}: ghost started at ${ghosts[0].ghost}`);
    assert.ok(
      ghosts.some((sample) => sample.t - ghosts[0].t >= 50 && sample.ghost <= 0.05),
      `${label}: ghost did not reach 0 after 25% ${JSON.stringify(ghosts.slice(0, 8))}`,
    );
  }
  if (width === 1280) {
    const navs = samples.filter((sample) => sample.dir === direction && sample.navT);
    assert.ok(navs.length > 1, `${label}: desktop nav was not sampled`);
    const shift = navs.map((sample) => {
      const match = /matrix\(([^)]+)\)/.exec(sample.navT);
      if (!match) return sample.navT === "none" ? 0 : null;
      return Number(match[1].split(",")[4]);
    }).filter((value) => value !== null);
    const peak = shift.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    near(peak, 52, 0.5, `${label}: desktop nav transform`);
  }
  return { moved: Math.round(moved * 10) / 10, first: first.x, last: last.x, cls: nav.cls };
}

function expectStill(nav, expectedX, label) {
  const samples = nav.samples;
  assert.ok(samples.length >= 2, `${label}: no samples`);
  assert.ok(samples.every((sample) => sample.dir === ""), `${label}: dir ${samples.map((sample) => sample.dir).join(",")}`);
  const xs = samples.map((sample) => sample.x);
  const moved = Math.max(...xs) - Math.min(...xs);
  assert.ok(moved < 1, `${label}: wordmark moved ${moved}`);
  near(samples[0].x, expectedX, 1.5, `${label}: wordmark x`);
  assert.deepEqual(nav.pseudos, [], `${label}: shell pseudos`);
  return { moved, x: samples[0].x, cls: nav.cls };
}

async function ready(page) {
  await page.waitForFunction(() => !!document.querySelector(".site-shell-wordmark"), null, { timeout: 15000 });
}

async function clickTo(page, href, via) {
  const arrived = page.waitForURL((url) => url.pathname === href);
  if (via === "menu") {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.locator(`.site-shell-menu a[href="${href}"]`).click();
  } else if (via === "back") {
    await page.locator("button.site-shell-back").click();
  } else if (via === "wordmark") {
    await page.locator("a.site-shell-wordmark").click();
  } else if (via === "corner") {
    await page.evaluate(() => {
      document.documentElement.dataset.standalone = "true";
    });
    await page.waitForFunction(() => {
      const node = document.querySelector("a.to-back");
      return !!node && getComputedStyle(node).display !== "none";
    });
    await page.locator("a.to-back").click();
  } else if (via === "motion") {
    await page.getByRole("link", { name: "Open the motion page" }).click();
  } else {
    const card = page.locator(`a.directory-card[href="${href}"]`);
    const nav = page.locator(`nav.site-shell-nav a[href="${href}"]`);
    if ((await card.count()) > 0 && (await card.first().isVisible())) await card.first().click();
    else if ((await nav.count()) > 0 && (await nav.first().isVisible())) await nav.first().click();
    else {
      await page.getByRole("button", { name: "Open menu" }).click();
      await page.locator(`.site-shell-menu a[href="${href}"]`).click();
    }
  }
  await arrived;
  await page.waitForLoadState("load");
}

async function geometry(page) {
  return page.evaluate(() => {
    const box = (selector) => {
      const node = document.querySelector(selector);
      if (!(node instanceof HTMLElement)) return null;
      const rect = node.getBoundingClientRect();
      return [rect.x, rect.y, rect.width, rect.height].map((value) => Math.round(value * 100) / 100);
    };
    const hit = (selector) => {
      const node = document.querySelector(selector);
      if (!(node instanceof HTMLElement)) return false;
      const rect = node.getBoundingClientRect();
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.height / 2;
      const target = document.elementFromPoint(x, y);
      return !!target && (target === node || node.contains(target));
    };
    const names = {};
    for (const node of document.querySelectorAll(".site-shell-back, .site-shell-wordmark, .site-shell-nav")) {
      names[getComputedStyle(node).viewTransitionName] = (names[getComputedStyle(node).viewTransitionName] ?? 0) + 1;
    }
    const footer = document.querySelector(".site-footer");
    return {
      back: box("button.site-shell-back"),
      word: box("a.site-shell-wordmark"),
      menu: box(".site-shell-menu-button"),
      top: box("a.to-top"),
      footer: footer instanceof HTMLElement ? Math.round(footer.getBoundingClientRect().top) : null,
      hitBack: hit("button.site-shell-back"),
      hitWord: hit("a.site-shell-wordmark"),
      names,
    };
  });
}

async function circles(page) {
  await page.evaluate(() => {
    document.documentElement.dataset.standalone = "true";
  });
  await page.waitForFunction(() => {
    const back = document.querySelector("a.to-back");
    const top = document.querySelector("a.to-top");
    return !!back && !!top && getComputedStyle(back).display !== "none";
  });
  return page.evaluate(() => {
    const backNode = document.querySelector("a.to-back");
    const topNode = document.querySelector("a.to-top");
    const back = backNode.getBoundingClientRect();
    const top = topNode.getBoundingClientRect();
    const backEnd = Number.parseFloat(getComputedStyle(backNode).insetBlockEnd);
    const topEnd = Number.parseFloat(getComputedStyle(topNode).insetBlockEnd);
    return {
      delta: Math.round(Math.abs(backEnd - topEnd) * 100) / 100,
      back: [back.width, back.height],
      top: [top.width, top.height],
    };
  });
}

async function themeToggle(page, label) {
  const result = await page.evaluate(async () => {
    const groups = new Set();
    const original = typeof document.startViewTransition === "function" ? document.startViewTransition.bind(document) : null;
    if (original) {
      document.startViewTransition = (callback) => {
        const transition = original(callback);
        const sample = () => {
          for (const animation of document.getAnimations()) {
            const pseudo = animation.effect?.pseudoElement ?? "";
            const match = /::view-transition-group\((.+)\)/.exec(pseudo);
            if (match) groups.add(match[1]);
          }
        };
        transition.ready.then(() => {
          sample();
          requestAnimationFrame(sample);
        }).catch(() => {});
        return transition;
      };
    }
    document.querySelector(".site-shell-theme-toggle").click();
    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
    return {
      dir: document.documentElement.getAttribute("data-nav-dir"),
      groups: [...groups],
      theme: document.documentElement.getAttribute("data-theme"),
    };
  });
  assert.equal(result.dir, null, `${label}: theme toggle set ${result.dir}`);
  assert.deepEqual(
    result.groups.filter((group) => group === "site-back" || group === "site-wordmark" || group === "site-nav"),
    [],
    `${label}: theme groups ${result.groups.join(",")}`,
  );
  return result;
}

function note(row) {
  report.push(row);
  const bits = row.summary ? JSON.stringify(row.summary) : "";
  console.log(`${row.label} ${bits}`);
}

async function runSuite(browser, engineName, width, theme, full) {
  const tag = (text) => `${engineName} ${width} ${theme} ${text}`;
  const { context, page } = await open(browser, { width, theme, reduced: false });
  try {
    const fromHome = full ? ["/about", "/now", "/resume", "/cli", "/portfolio", "/design", "/blog"] : ["/about", "/blog"];
    for (const href of fromHome) {
      await page.goto(`${origin}/`);
      await ready(page);
      await clickTo(page, href, "card");
      const nav = await waitArrival(page, "from-home");
      const summaryRow = expectGlide(nav, "from-home", width, tag(`/ to ${href} card`));
      assert.ok(nav.shellCls <= 0.0005, tag(`/ to ${href} shell CLS ${nav.shellCls} page CLS ${nav.cls}`));
      note({ kind: "from-home", label: tag(`/ to ${href} card`), summary: { ...summaryRow, cls: nav.cls, shellCls: nav.shellCls } });
    }
    if (full && width === 375) {
      for (const href of ["/about", "/now", "/resume", "/cli"]) {
        await page.goto(`${origin}/`);
        await ready(page);
        await clickTo(page, href, "menu");
        const nav = await waitArrival(page, "from-home");
        const summaryRow = expectGlide(nav, "from-home", width, tag(`/ to ${href} menu`));
        note({ kind: "from-home-menu", label: tag(`/ to ${href} menu`), summary: summaryRow });
      }
    }

    await page.goto(`${origin}/`);
    await ready(page);
    await clickTo(page, "/about", "card");
    await waitArrival(page, "from-home");
    await page.waitForFunction(() => {
      const word = document.querySelector("a.site-shell-wordmark");
      if (!word) return false;
      const transform = getComputedStyle(word).transform;
      const animations = word.getAnimations().filter((animation) => String(animation.animationName).startsWith("snicol-glide"));
      const glideDone = animations.every((animation) => animation.playState === "finished") && (transform === "none" || transform === "matrix(1, 0, 0, 1, 0, 0)");
      return glideDone && !document.documentElement.matches(":active-view-transition");
    });
    const box = await geometry(page);
    assert.deepEqual([box.back[2], box.back[3]], [44, 44], tag(`back box ${box.back}`));
    near(box.back[0], HOME_X[width], 1, tag("back x"));
    near(box.back[1], width === 375 ? 8 : 10, 1, tag("back y"));
    near(box.word[0], SUB_X[width], 1, tag("wordmark rest"));
    assert.ok(box.word[0] >= box.back[0] + box.back[2] - 0.5, tag(`overlap word ${box.word[0]} back ${box.back}`));
    assert.equal(box.hitBack, true, tag("back hit"));
    assert.equal(box.hitWord, true, tag("wordmark hit"));
    assert.ok(!("site-back" in box.names) && !("site-wordmark" in box.names) && !("site-nav" in box.names), tag(`names ${JSON.stringify(box.names)}`));
    if (width === 375) {
      const level = await circles(page);
      near(level.delta, 0, 0.05, tag("floating circles"));
      near(level.back[0], 44, 0.5, tag("corner back width"));
      near(level.back[1], 44, 0.5, tag("corner back height"));
      near(level.top[0], 44, 0.5, tag("back to top width"));
      note({ kind: "geometry", label: tag("rest and circles"), summary: { back: box.back, word: box.word, circles: level, footer: box.footer } });
    } else {
      note({ kind: "geometry", label: tag("rest"), summary: { back: box.back, word: box.word, footer: box.footer } });
    }
    {
      // A fresh history, Home then About, so Back has one entry to return to.
      const isolated = await open(browser, { width, theme, reduced: false });
      try {
        await isolated.page.goto(`${origin}/`);
        await ready(isolated.page);
        await clickTo(isolated.page, "/about", "card");
        await waitArrival(isolated.page, "from-home");
        await clickTo(isolated.page, "/", "corner");
        const corner = await waitArrival(isolated.page, "to-home");
        note({ kind: "to-home", label: tag("about to / corner"), summary: expectGlide(corner, "to-home", width, tag("about to / corner")) });
      } finally {
        await isolated.context.close();
      }
    }

    for (const via of ["back", "wordmark"]) {
      const isolated = await open(browser, { width, theme, reduced: false });
      try {
        await isolated.page.goto(`${origin}/`);
        await ready(isolated.page);
        await clickTo(isolated.page, "/about", "card");
        await waitArrival(isolated.page, "from-home");
        await clickTo(isolated.page, "/", via);
        const nav = await waitArrival(isolated.page, "to-home");
        note({ kind: "to-home", label: tag(`about to / ${via}`), summary: expectGlide(nav, "to-home", width, tag(`about to / ${via}`)) });
      } finally {
        await isolated.context.close();
      }
    }
    for (const href of ["/portfolio", "/blog"]) {
      await page.goto(origin + href);
      await ready(page);
      await clickTo(page, "/", "wordmark");
      const nav = await waitArrival(page, "to-home");
      note({ kind: "to-home", label: tag(`${href} to / wordmark`), summary: expectGlide(nav, "to-home", width, tag(`${href} to / wordmark`)) });
    }

    {
      const isolated = await open(browser, { width, theme, reduced: false });
      try {
        await isolated.page.goto(`${origin}/`);
        await ready(isolated.page);
        await clickTo(isolated.page, "/about", "card");
        await waitArrival(isolated.page, "from-home");
        await isolated.page.evaluate((stamp) => sessionStorage.setItem("snicol-nav", stamp), `s.${Date.now()}`);
        const arrived = isolated.page.waitForURL((url) => url.pathname === "/");
        await isolated.page.goBack();
        await arrived;
        await isolated.page.waitForLoadState("load");
        const nav = await waitArrival(isolated.page, "to-home");
        note({ kind: "to-home", label: tag("history.back with stamp"), summary: expectGlide(nav, "to-home", width, tag("history.back with stamp")) });
      } finally {
        await isolated.context.close();
      }
    }

    {
      const isolated = await open(browser, { width, theme, reduced: false });
      try {
        await isolated.page.goto(`${origin}/`);
        await ready(isolated.page);
        await clickTo(isolated.page, "/about", "card");
        await waitArrival(isolated.page, "from-home");
        await isolated.page.evaluate(() => sessionStorage.removeItem("snicol-nav"));
        const arrived = isolated.page.waitForURL((url) => url.pathname === "/");
        await isolated.page.goBack();
        await arrived;
        await isolated.page.waitForLoadState("load");
        const nav = await waitArrival(isolated.page, "");
        note({ kind: "still", label: tag("goBack without stamp"), summary: expectStill(nav, HOME_X[width], tag("goBack without stamp")) });
      } finally {
        await isolated.context.close();
      }
    }

    await page.goto(`${origin}/about`);
    await ready(page);
    await clickTo(page, "/resume", "card");
    note({ kind: "still", label: tag("about to resume"), summary: expectStill(await waitArrival(page, ""), SUB_X[width], tag("about to resume")) });
    await page.goto(`${origin}/about`);
    await ready(page);
    await clickTo(page, "/portfolio", "card");
    note({ kind: "still", label: tag("about to portfolio"), summary: expectStill(await waitArrival(page, ""), SUB_X[width], tag("about to portfolio")) });

    await page.evaluate(() => sessionStorage.removeItem("snicol-nav"));
    await page.goto(`${origin}/design`);
    await ready(page);
    await waitArrival(page, "");
    const beforeMotion = await page.evaluate(() => document.querySelector("a.site-shell-wordmark").getBoundingClientRect().x);
    await clickTo(page, "/design/motion", "motion");
    await page.waitForFunction(() => !!document.getElementById("motion-title"));
    const afterMotion = await page.evaluate(() => ({
      x: document.querySelector("a.site-shell-wordmark").getBoundingClientRect().x,
      dir: document.documentElement.getAttribute("data-nav-dir"),
    }));
    assert.equal(afterMotion.dir, null, tag("design motion dir"));
    near(afterMotion.x, beforeMotion, 0.6, tag("design motion x"));
    note({ kind: "client", label: tag("design to motion"), summary: { x: afterMotion.x, dir: afterMotion.dir } });

    await page.evaluate(() => sessionStorage.removeItem("snicol-nav"));
    await page.goto(`${origin}/about`);
    await ready(page);
    const cold = await waitArrival(page, "");
    note({ kind: "still", label: tag("cold about"), summary: expectStill(cold, SUB_X[width], tag("cold about")) });
    await page.reload();
    await page.waitForLoadState("load");
    const reloaded = await waitArrival(page, "");
    note({ kind: "still", label: tag("reload about"), summary: expectStill(reloaded, SUB_X[width], tag("reload about")) });

    await page.goto(`${origin}/`);
    await ready(page);
    await page.evaluate(() => sessionStorage.setItem("snicol-nav", `h.${Date.now() - 9000}`));
    await page.goto(`${origin}/about`);
    await page.waitForLoadState("load");
    note({ kind: "still", label: tag("stale stamp"), summary: expectStill(await waitArrival(page, ""), SUB_X[width], tag("stale stamp")) });

    await page.goto(`${origin}/`);
    await ready(page);
    const quiet = await page.evaluate(() => {
      sessionStorage.setItem("snicol-nav", `s.${Date.now()}`);
      const event = new PageTransitionEvent("pageshow", { persisted: false });
      window.dispatchEvent(event);
      return { dir: document.documentElement.getAttribute("data-nav-dir"), stamp: sessionStorage.getItem("snicol-nav") };
    });
    assert.equal(quiet.dir, null, tag("pageshow not persisted"));
    assert.match(quiet.stamp ?? "", /^s\./, tag("pageshow not persisted keeps the stamp"));
    const persisted = await page.evaluate(() => {
      const event = new PageTransitionEvent("pageshow", { persisted: true });
      window.dispatchEvent(event);
      return { dir: document.documentElement.getAttribute("data-nav-dir"), stamp: sessionStorage.getItem("snicol-nav") };
    });
    assert.equal(persisted.dir, "to-home", tag("pageshow persisted"));
    assert.equal(persisted.stamp, null, tag("pageshow consumed the stamp"));
    await page.waitForFunction(() => document.documentElement.hasAttribute("data-nav-go"));
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-nav-dir") && !document.documentElement.hasAttribute("data-nav-go"));
    note({ kind: "pageshow", label: tag("pageshow persisted"), summary: { dir: "to-home", cleared: true } });

    await page.goto(`${origin}/about`);
    await ready(page);
    await waitArrival(page, "");
    const themeResult = await themeToggle(page, tag("theme"));
    note({ kind: "theme", label: tag("theme toggle"), summary: themeResult });

    if (full && engineName === "chromium" && theme === "light") {
      // Attaching Preload CDP disables prerender (PrerenderingDisabledByDevTools), and this
      // Chromium does not activate a prerender once the service worker starts. Hover still
      // issues the speculation request. The click must glide either way. prerenderingchange
      // itself is covered in theme.test.mjs.
      await page.goto(`${origin}/`);
      await ready(page);
      const speculation = page.waitForRequest((request) => {
        try {
          return new URL(request.url()).pathname === "/about";
        } catch {
          return false;
        }
      }, { timeout: 4000 }).catch(() => null);
      await page.locator('a.directory-card[href="/about"]').hover();
      const request = await speculation;
      await clickTo(page, "/about", "card");
      const nav = await waitArrival(page, "from-home");
      const activation = await page.evaluate(() => {
        const timing = performance.getEntriesByType("navigation")[0];
        return timing && "activationStart" in timing ? timing.activationStart : 0;
      });
      note({
        kind: "prerender",
        label: tag("prerender about"),
        summary: {
          ...expectGlide(nav, "from-home", width, tag("prerender about")),
          activation,
          speculation: request ? request.resourceType() : "none",
        },
      });
    }
  } finally {
    await context.close();
  }

  const reduced = await open(browser, { width, theme, reduced: true });
  try {
    await reduced.page.goto(`${origin}/`);
    await ready(reduced.page);
    await clickTo(reduced.page, "/about", "card");
    const nav = await waitArrival(reduced.page, "");
    const xs = nav.samples.map((sample) => sample.x);
    assert.ok(Math.max(...xs) - Math.min(...xs) < 1, tag(`reduced travel ${Math.max(...xs) - Math.min(...xs)}`));
    near(nav.samples[0].x, SUB_X[width], 1.5, tag("reduced resting x"));
    note({ kind: "reduced", label: tag("reduced home to about"), summary: { x: nav.samples[0].x, moved: Math.max(...xs) - Math.min(...xs) } });
  } finally {
    await reduced.context.close();
  }
}

// Row 194. A same-app next/link leaves snicol-nav in place. Browser Back to
// Home inside 5 s must not glide. Header Back to Home still must.
async function runRow194(browser, engineName) {
  const width = 375;
  const theme = "light";

  async function browserBackHome(section, child, openChild) {
    const isolated = await open(browser, { width, theme, reduced: false });
    const label = `${engineName} browser back ${section}`;
    try {
      await isolated.page.goto(`${origin}/`);
      await ready(isolated.page);
      await clickTo(isolated.page, section, "card");
      await waitArrival(isolated.page, "from-home");
      await openChild(isolated.page);
      await isolated.page.waitForFunction((path) => location.pathname === path, child);
      const age = await isolated.page.evaluate(() => {
        const stamp = sessionStorage.getItem("snicol-nav");
        return stamp && stamp.startsWith("s.") ? Date.now() - Number(stamp.slice(2)) : null;
      });
      assert.ok(age !== null && age >= 0 && age < 5000, `${label}: stamp age ${age}`);
      await isolated.page.evaluate(() => {
        window.__snicolDoc = 1;
      });
      const backToSection = isolated.page.waitForURL((url) => url.pathname === section);
      await isolated.page.goBack();
      await backToSection;
      assert.equal(await isolated.page.evaluate(() => window.__snicolDoc), 1, `${label}: section Back reloaded`);
      await isolated.page.waitForFunction(() => sessionStorage.getItem("snicol-nav") === null);
      const backHome = isolated.page.waitForURL((url) => url.pathname === "/");
      await isolated.page.goBack();
      await backHome;
      await isolated.page.waitForLoadState("load");
      const nav = await waitArrival(isolated.page, "");
      note({ kind: "still", label, summary: expectStill(nav, HOME_X[width], label) });
    } finally {
      await isolated.context.close();
    }
  }

  await browserBackHome("/design", "/design/motion", async (page) => {
    await clickTo(page, "/design/motion", "motion");
  });
  await browserBackHome("/portfolio", "/portfolio/automated-insights", async (page) => {
    const arrived = page.waitForURL((url) => url.pathname === "/portfolio/automated-insights");
    await page.locator('a.work-card[href$="/automated-insights"]').click();
    await arrived;
  });

  const header = await open(browser, { width, theme, reduced: false });
  const headerLabel = `${engineName} header back design to home`;
  try {
    await header.page.goto(`${origin}/`);
    await ready(header.page);
    await clickTo(header.page, "/design", "card");
    await waitArrival(header.page, "from-home");
    await clickTo(header.page, "/design/motion", "motion");
    await header.page.waitForFunction(() => location.pathname === "/design/motion");
    await header.page.evaluate(() => {
      window.__snicolDoc = 1;
    });
    const backToDesign = header.page.waitForURL((url) => url.pathname === "/design");
    await header.page.locator("button.site-shell-back").click();
    await backToDesign;
    assert.equal(await header.page.evaluate(() => window.__snicolDoc), 1, `${headerLabel}: design Back reloaded`);
    await header.page.waitForFunction(() => sessionStorage.getItem("snicol-nav") === null);
    const mid = await header.page.evaluate(() => ({
      dir: document.documentElement.getAttribute("data-nav-dir"),
      x: document.querySelector("a.site-shell-wordmark").getBoundingClientRect().x,
    }));
    assert.notEqual(mid.dir, "to-home", `${headerLabel}: client step set ${mid.dir}`);
    near(mid.x, SUB_X[width], 1.5, `${headerLabel}: wordmark after client Back`);
    const backHome = header.page.waitForURL((url) => url.pathname === "/");
    await header.page.locator("button.site-shell-back").click();
    await backHome;
    await header.page.waitForLoadState("load");
    const nav = await waitArrival(header.page, "to-home");
    note({ kind: "to-home", label: headerLabel, summary: expectGlide(nav, "to-home", width, headerLabel) });
  } finally {
    await header.context.close();
  }
}

const engines = Object.entries({ chromium, webkit }).filter(([name]) => !engineFilter || name === engineFilter);
if (engines.length === 0) throw new Error(`PROOF_ENGINE ${engineFilter} is not chromium or webkit`);
const widths = process.env.PROOF_WIDTH ? [Number(process.env.PROOF_WIDTH)] : [375, 1280];

for (const [engineName, engine] of engines) {
  const browser = await engine.launch();
  try {
    if (process.env.PROOF_ROW !== "194") {
      for (const width of widths) {
        for (const theme of ["light", "dark"]) {
          await runSuite(browser, engineName, width, theme, theme === "light");
        }
      }
      const { context, page } = await open(browser, { width: 375, theme: "light", reduced: false });
      try {
        const response = await page.goto(`${origin}/`);
        const headers = response?.headers() ?? {};
        const html = await page.content();
        assert.match(html, /snicol-nav/);
        assert.match(html, /data-nav-dir/);
        assert.doesNotMatch(html, /view-transition-name\s*:\s*site-(?:back|wordmark|nav)/);
        assert.match(headers["cache-control"] ?? "", /s-maxage=600/, `cache-control ${headers["cache-control"]}`);
        note({
          kind: "headers",
          label: `${engineName} home headers`,
          summary: { cacheControl: headers["cache-control"] ?? "", vary: headers.vary ?? "" },
        });
      } finally {
        await context.close();
      }
    }
    await runRow194(browser, engineName);
  } finally {
    await browser.close();
  }
}

if (process.env.PROOF_REPORT) writeFileSync(process.env.PROOF_REPORT, JSON.stringify({ origin, cases: report }, null, 2));
console.log("back-arrow-transition proof: all checks passed");
