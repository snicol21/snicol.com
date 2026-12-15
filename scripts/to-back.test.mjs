import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium, devices, webkit } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const toTopCss = readFileSync(new URL("../packages/ui/src/styles/to-top.css", import.meta.url), "utf8");
const require = createRequire(new URL("../packages/ui/package.json", import.meta.url));
const { ModuleKind, ScriptTarget, transpileModule } = require("typescript");
const toTopJs = transpileModule(readFileSync(new URL("../packages/ui/src/to-top.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
}).outputText.replaceAll("export ", "");

// No engine can emulate display-mode, so the fixture swaps the query for an always-true one. The query text is asserted separately.
const standaloneQuery = "(display-mode: standalone)";

const menu = `<nav class="site-shell-menu" aria-label="Site menu" hidden><ul><li><a href="/blog">Blog</a></li></ul></nav>`;
function pageHtml(spacerScreens, real, fit) {
  const viewport =
    fit === "cover"
      ? "width=device-width, initial-scale=1, viewport-fit=cover"
      : "width=device-width, initial-scale=1";
  return `<!doctype html><html lang="en"><head>
<meta name="viewport" content="${viewport}" />
<link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
<link rel="stylesheet" href="/packages/ui/src/styles/site-shell.css" />
<link rel="stylesheet" href="/to-back.css${real ? "?real=1" : ""}" />
<style>html,body{margin:0;scroll-behavior:auto}</style></head><body>
<div class="site-shell" id="top" tabindex="-1">
  <header class="site-shell-bar"><div class="site-frame">
    <div class="site-shell-brand">
      <button class="site-shell-back snicol-bar" type="button" aria-label="Back"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M10 3.5 5.5 8 10 12.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></button>
      <a class="site-shell-wordmark" href="/">snicol.com</a>
    </div>
    <div class="site-shell-tools">
      <button class="site-shell-icon-button site-shell-menu-button" type="button" aria-label="Open menu"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M3 8h10M3 11.5h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
      ${menu}
    </div>
  </div></header>
  <div class="site-shell-main" id="main-content" tabindex="-1"><div class="site-frame"><div id="spacer" style="height:${spacerScreens * 100}vh"></div></div></div>
  <div class="to-top-rail"><div class="site-frame">
    <a aria-label="Back" class="to-back" data-no-pending href="/blog"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M19 12H5M10.5 17.5 5 12l5.5-5.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></a>
    <a aria-label="Back to top" class="to-top" href="#top"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></a>
  </div></div>
</div></body></html>`;
}

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
}

function articleBody() {
  const md = readFileSync(join(root, "apps/content/src/content/big-o-notation.md"), "utf8");
  const parts = ["<h1>Big O notation</h1>"];
  let code = false;
  for (const line of md.split("\n")) {
    if (line.startsWith("```")) {
      code = !code;
      continue;
    }
    if (code || line.trim() === "") continue;
    if (line.startsWith("## ")) parts.push(`<h2>${escapeHtml(line.slice(3))}</h2>`);
    else if (line.startsWith("- ")) parts.push(`<p>${escapeHtml(line.slice(2))}</p>`);
    else parts.push(`<p>${escapeHtml(line)}</p>`);
  }
  return parts.join("");
}

function blogHtml(real) {
  return `<!doctype html><html lang="en"><head>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
<link rel="stylesheet" href="/packages/ui/src/styles/site-shell.css" />
<link rel="stylesheet" href="/to-back.css${real ? "?real=1" : ""}" />
<style>
  html,body{margin:0;scroll-behavior:auto;background:#fbfaf7;color:#11141a;font:16px/1.5 system-ui,sans-serif}
  .site-shell-bar{background:#fbfaf7}
  .article h1,.article h2{font:600 1.35rem/1.2 system-ui,sans-serif;margin:1.25rem 0 0.5rem}
  .article p{margin:0 0 0.75rem}
</style></head><body>
<div class="site-shell" id="top" tabindex="-1">
  <header class="site-shell-bar"><div class="site-frame">
    <div class="site-shell-brand">
      <button class="site-shell-back snicol-bar" type="button" aria-label="Back"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M10 3.5 5.5 8 10 12.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></button>
      <a class="site-shell-wordmark" href="/">snicol.com</a>
    </div>
    <div class="site-shell-tools">
      <button class="site-shell-icon-button site-shell-menu-button" type="button" aria-label="Open menu"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M3 8h10M3 11.5h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
      ${menu}
    </div>
  </div></header>
  <div class="site-shell-main" id="main-content" tabindex="-1"><div class="site-frame"><article class="article">${articleBody()}</article></div></div>
  <div class="to-top-rail"><div class="site-frame">
    <a aria-label="Back" class="to-back" data-no-pending href="/blog"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M19 12H5M10.5 17.5 5 12l5.5-5.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></a>
    <a aria-label="Back to top" class="to-top" href="#top"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></a>
  </div></div>
</div></body></html>`;
}

const types = new Map([[".css", "text/css"]]);
function serve() {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/blog/big-o-notation") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(blogHtml(url.searchParams.get("real") === "1"));
      return;
    }
    if (url.pathname === "/page") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(pageHtml(3, url.searchParams.get("real") === "1", url.searchParams.get("fit") === "cover" ? "cover" : ""));
      return;
    }
    if (url.pathname === "/blog") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end("<!doctype html><title>Blog</title><p>Blog</p>");
      return;
    }
    if (url.pathname === "/to-back.css") {
      response.writeHead(200, { "content-type": "text/css; charset=utf-8" });
      response.end(url.searchParams.get("real") === "1" ? toTopCss : toTopCss.replaceAll(standaloneQuery, "(min-width: 0px)"));
      return;
    }
    const relative = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, "");
    if (relative.startsWith("..") || relative.includes(`..${sep}`)) {
      response.writeHead(403);
      response.end();
      return;
    }
    try {
      const body = readFileSync(join(root, relative));
      response.writeHead(200, { "content-type": types.get(extname(relative)) ?? "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("fixture has no port");
      resolve({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

function near(actual, expected, tolerance, label) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected} ± ${tolerance}, got ${actual}`);
}

// Same formula as to-top.test.mjs. gap is the circle's distance from both screen edges, radius is the corner mask.
function clearance(radius, gap) {
  return radius - (Math.SQRT2 * (radius - 22 - gap) + 22);
}

const read = (page) =>
  page.evaluate(() => {
    const back = document.querySelector(".to-back");
    const top = document.querySelector(".to-top");
    const rail = document.querySelector(".to-top-rail");
    const frame = document.querySelector(".to-top-rail > .site-frame");
    if (!(back instanceof HTMLElement) || !(top instanceof HTMLElement) || !(rail instanceof HTMLElement) || !(frame instanceof HTMLElement)) return null;
    const style = getComputedStyle(back);
    const rect = back.getBoundingClientRect();
    const topRect = top.getBoundingClientRect();
    const frameRect = frame.getBoundingClientRect();
    const bar = document.querySelector(".site-shell-bar .site-frame");
    const pad = bar instanceof HTMLElement ? Number.parseFloat(getComputedStyle(bar).paddingLeft) : 0;
    return {
      display: style.display,
      width: rect.width,
      height: rect.height,
      leftGap: rect.left - frameRect.left,
      bottomGap: rail.getBoundingClientRect().height - rect.bottom,
      railBottomVsTop: Number.parseFloat(style.insetBlockEnd) - Number.parseFloat(getComputedStyle(top).insetBlockEnd),
      topRightGap: frameRect.right - topRect.right,
      pad,
      transition: style.transitionDuration,
      touchAction: style.touchAction,
      textDecoration: style.textDecorationLine,
      animation: style.animationName,
      willChange: style.willChange,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });

const engines = [
  { name: "chromium", launch: () => chromium.launch(), phone: { isMobile: true, hasTouch: true } },
  { name: "webkit", launch: () => webkit.launch(), phone: devices["iPhone 13"] },
];

test("source: standalone-only, mirrors back to top, no motion", () => {
  assert.match(toTopCss, /@media \(display-mode: standalone\) and \(pointer: coarse\) \{\s*\.to-back \{\s*display:\s*inline-grid;/);
  assert.match(toTopCss, /html\[data-standalone="true"\] \.to-back \{\s*display:\s*inline-grid;/);
  assert.match(toTopCss, /\.to-back \{[^}]*display:\s*none;/);
  assert.match(toTopCss, /\.to-back \{[^}]*inset-inline-start:\s*calc\(max\(var\(--site-frame-pad\), env\(safe-area-inset-left, 0px\)\) \+ var\(--to-top-glyph-inset\)\);/);
  assert.equal(toTopCss.match(/inset-block-end:\s*var\(--to-corner-block-end\);/g)?.length, 1);
  assert.match(toTopCss, /\.to-top,\s*\n\.to-back \{\s*touch-action:\s*manipulation;\s*inset-block-end:\s*var\(--to-corner-block-end\);/);
  assert.match(
    toTopCss,
    /--to-corner-block-end:\s*calc\(var\(--site-frame-pad\) \+ var\(--to-top-glyph-inset\) \+ var\(--to-corner-safe-bottom, 0px\)\);/,
  );
  assert.equal(toTopCss.match(/safe-area-inset-bottom/g)?.length, 1);
  assert.doesNotMatch(toTopCss, /translate\s*:/);
  const block = toTopCss.slice(toTopCss.indexOf(".to-back {"), toTopCss.indexOf("@supports (animation-timeline: scroll()) {"));
  assert.doesNotMatch(block, /env\(safe-area-inset-bottom/);
  assert.doesNotMatch(block, /animation|will-change|backdrop-filter|filter:|translate:/);
  assert.match(toTopCss, /:is\(\.to-top, \.to-back\) \{\s*animation:\s*none;\s*opacity:\s*0;\s*visibility:\s*hidden;\s*pointer-events:\s*none;/);
  assert.match(toTopCss, /\.to-top,\s*\n\.to-back \{\s*touch-action:\s*manipulation;/);
  assert.match(toTopCss, /\.to-back \{[^}]*text-decoration:\s*none;/);
  const fineAt = toTopCss.indexOf("@media (hover: hover) and (pointer: fine)");
  const forcedAt = toTopCss.indexOf("@media (forced-colors: active)");
  assert.equal(toTopCss.slice(0, fineAt).includes(".to-back:hover"), false);
  assert.equal(toTopCss.slice(fineAt, forcedAt).includes(".to-back:hover"), true);
  assert.equal(toTopCss.slice(forcedAt).includes(".to-back:hover"), true);
});

for (const engine of engines) {
  test(`${engine.name}: regular browser renders nothing, standalone and iOS fallback render the circle`, async () => {
    const { server, origin } = await serve();
    let browser;
    try {
      browser = await engine.launch();
      for (const theme of ["light", "dark"]) {
        for (const [width, height] of [[375, 812], [393, 852], [768, 1024]]) {
          const options = { ...engine.phone, viewport: { width, height }, colorScheme: theme };

          // 1. Regular browser: real CSS (display-mode never matches here), no data attribute.
          let context = await browser.newContext(options);
          let page = await context.newPage();
          await page.goto(`${origin}/page?real=1`);
          const hidden = await read(page);
          assert.equal(hidden?.display, "none", `${engine.name} ${theme} ${width} browser display`);
          assert.equal(hidden?.width, 0, `${engine.name} ${theme} ${width} browser box`);
          const under = await page.evaluate(() => document.elementFromPoint(26.75 + 22, window.innerHeight - 26.75 - 22)?.className ?? "");
          assert.ok(!String(under).includes("to-back"), "browser: nothing hit at the corner");
          await context.close();

          // 2. iOS fallback: real CSS, navigator.standalone === true would set the attribute through bindToTop.
          context = await browser.newContext(options);
          page = await context.newPage();
          await page.goto(`${origin}/page?real=1`);
          await page.evaluate(() => {
            document.documentElement.dataset.standalone = "true";
          });
          const fallback = await read(page);
          assert.equal(fallback?.display, "grid", `${engine.name} ${width} fallback display`);
          await context.close();

          // 3. Standalone: display-mode swapped for an always-true query. Geometry is measured here.
          context = await browser.newContext(options);
          page = await context.newPage();
          await page.goto(`${origin}/page`);
          await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
          const shown = await read(page);
          assert.ok(shown, "standalone read");
          near(shown.width, 44, 0.01, "width");
          near(shown.height, 44, 0.01, "height");
          const expected = 10.75 + shown.pad;
          near(shown.leftGap, expected, 0.5, `${engine.name} ${theme} ${width} left`);
          near(shown.bottomGap, expected, 0.5, `${engine.name} ${theme} ${width} bottom`);
          near(shown.railBottomVsTop, 0, 0.01, "same bottom offset as back to top");
          assert.ok(clearance(62, shown.leftGap) >= 20, `R62 clearance ${clearance(62, shown.leftGap)}`);
          assert.ok(clearance(55, shown.leftGap) >= 24, `R55 clearance ${clearance(55, shown.leftGap)}`);
          assert.equal(shown.animation, "none");
          assert.equal(shown.willChange, "auto");
          assert.equal(shown.touchAction, "manipulation");
          assert.equal(shown.textDecoration, "none");
          const hoverFine = await page.evaluate(() => window.matchMedia("(hover: hover) and (pointer: fine)").matches);
          assert.equal(hoverFine, false, `${engine.name} ${width} coarse pointer does not match the hover rule`);
          const hit = await page.evaluate(() => {
            const back = document.querySelector(".to-back");
            if (!(back instanceof HTMLElement)) return "";
            const rect = back.getBoundingClientRect();
            const node = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            return node instanceof Element ? (node.closest(".to-back")?.className ?? "") : "";
          });
          assert.match(hit, /to-back/, `${engine.name} ${width} center hit`);
          assert.ok(shown.scrollWidth <= shown.clientWidth + 1, "no horizontal scroll");

          await page.focus(".to-back");
          await page.keyboard.press("Tab");
          await page.keyboard.press("Shift+Tab");
          const ring = await page.evaluate(() => {
            const style = getComputedStyle(document.querySelector(".to-back"));
            return { width: style.outlineWidth, offset: style.outlineOffset, style: style.outlineStyle };
          });
          assert.deepEqual(ring, { width: "2px", offset: "3px", style: "solid" });

          await page.click(".site-shell-menu-button");
          await page.evaluate(() => document.querySelector(".site-shell-menu")?.removeAttribute("hidden"));
          const open = await page.evaluate(() => {
            const style = getComputedStyle(document.querySelector(".to-back"));
            return { visibility: style.visibility, pointerEvents: style.pointerEvents };
          });
          assert.deepEqual(open, { visibility: "hidden", pointerEvents: "none" }, "hidden while menu is open");
          await context.close();
        }
      }

      // A tap with no script follows the href, including when the URL already has a hash.
      const quiet = await browser.newContext({ ...engine.phone, javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
      const quietPage = await quiet.newPage();
      await quietPage.goto(`${origin}/page#section`);
      await quietPage.click(".to-back");
      await quietPage.waitForURL(/\/blog$/);
      await quiet.close();

      // 4. Desktop-class pointer: standalone query true, no coarse pointer, still hidden.
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      await page.goto(`${origin}/page`);
      const desktop = await read(page);
      assert.equal(desktop?.display, "none", `${engine.name} desktop standalone is hidden`);
      const fineHover = await page.evaluate(() => window.matchMedia("(hover: hover) and (pointer: fine)").matches);
      assert.equal(fineHover, true, `${engine.name} desktop matches the hover rule while the control stays hidden`);
      await context.close();

      // 5. Reduced motion: no transition.
      const reducedContext = await browser.newContext({ ...engine.phone, viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });
      const reducedPage = await reducedContext.newPage();
      await reducedPage.goto(`${origin}/page`);
      const reduced = await read(reducedPage);
      assert.equal(reduced?.transition, "0s");
      await reducedContext.close();
    } finally {
      await browser?.close();
      server.close();
    }
  });
}

function levelRead(page) {
  return page.evaluate(() => {
    const back = document.querySelector(".to-back");
    const top = document.querySelector(".to-top");
    const rail = document.querySelector(".to-top-rail");
    const frame = document.querySelector(".to-top-rail > .site-frame");
    if (!(back instanceof HTMLElement) || !(top instanceof HTMLElement) || !(rail instanceof HTMLElement) || !(frame instanceof HTMLElement)) return null;
    const backRect = back.getBoundingClientRect();
    const topRect = top.getBoundingClientRect();
    const railRect = rail.getBoundingClientRect();
    const backStyle = getComputedStyle(back);
    const topStyle = getComputedStyle(top);
    return {
      bottomDelta: backRect.bottom - topRect.bottom,
      centerDelta: (backRect.top + backRect.bottom) / 2 - ((topRect.top + topRect.bottom) / 2),
      backInset: Number.parseFloat(backStyle.insetBlockEnd),
      topInset: Number.parseFloat(topStyle.insetBlockEnd),
      backTranslate: backStyle.translate,
      topTranslate: topStyle.translate,
      backGap: railRect.bottom - backRect.bottom,
      railHeight: railRect.height,
      viewport: document.querySelector('meta[name="viewport"]')?.getAttribute("content") ?? "",
    };
  });
}

for (const engine of engines) {
  test(`${engine.name}: both circles share one bottom edge at inset 0 and at 34px`, async () => {
    const { server, origin } = await serve();
    let browser;
    try {
      browser = await engine.launch();
      for (const fit of ["plain", "cover"]) {
        const context = await browser.newContext({ ...engine.phone, viewport: { width: 375, height: 812 } });
        const page = await context.newPage();
        await page.goto(`${origin}/page${fit === "cover" ? "?fit=cover" : ""}`);
        // The shown keyframe and the data-shown fallback both end at translate none. Pin that resting state so the edge check does not depend on a scroll timeline.
        await page.addStyleTag({
          content: ".to-top{animation:none;opacity:1;visibility:visible;pointer-events:auto;translate:none}",
        });
        await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
        await page.waitForFunction(() => {
          const top = document.querySelector(".to-top");
          if (!(top instanceof HTMLElement)) return false;
          const style = getComputedStyle(top);
          return style.visibility === "visible" && Number.parseFloat(style.opacity) >= 0.99 && (style.translate === "none" || style.translate === "0px 0px");
        });
        const zero = await levelRead(page);
        assert.ok(zero, fit);
        if (fit === "cover") assert.match(zero.viewport, /viewport-fit=cover/);
        else assert.doesNotMatch(zero.viewport, /viewport-fit/);
        near(zero.bottomDelta, 0, 0.05, `${engine.name} ${fit} inset 0 bottom`);
        near(zero.centerDelta, 0, 0.05, `${engine.name} ${fit} inset 0 center`);
        near(zero.backInset, zero.topInset, 0.05, `${engine.name} ${fit} inset 0 specified`);
        near(zero.backGap, 26.75, 0.5, `${engine.name} ${fit} inset 0 gap`);
        assert.ok(clearance(62, zero.backGap) >= 20, `${engine.name} ${fit} R62 ${clearance(62, zero.backGap)}`);
        assert.ok(clearance(55, zero.backGap) >= 24, `${engine.name} ${fit} R55 ${clearance(55, zero.backGap)}`);
        const tallInset = zero.backInset;
        const tallRail = zero.railHeight;

        await page.evaluate(() => {
          document.querySelector(".to-top-rail")?.style.setProperty("--to-corner-safe-bottom", "34px");
        });
        const lifted = await levelRead(page);
        assert.ok(lifted, `${fit} lifted`);
        near(lifted.bottomDelta, 0, 0.05, `${engine.name} ${fit} inset 34 bottom`);
        near(lifted.centerDelta, 0, 0.05, `${engine.name} ${fit} inset 34 center`);
        near(lifted.backInset, lifted.topInset, 0.05, `${engine.name} ${fit} inset 34 specified`);
        near(lifted.backGap, 60.75, 0.5, `${engine.name} ${fit} inset 34 gap`);
        near(lifted.backGap - zero.backGap, 34, 0.5, `${engine.name} ${fit} both circles lift by the inset`);

        await page.setViewportSize({ width: 375, height: 640 });
        await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
        await page.waitForFunction(() => {
          const top = document.querySelector(".to-top");
          if (!(top instanceof HTMLElement)) return false;
          const style = getComputedStyle(top);
          return Number.parseFloat(style.opacity) >= 0.99 && (style.translate === "none" || style.translate === "0px 0px");
        });
        const short = await levelRead(page);
        assert.ok(short, `${fit} short`);
        near(short.backInset, tallInset + 34, 0.5, `${engine.name} ${fit} offset stays a length when the viewport shrinks`);
        near(short.bottomDelta, 0, 0.05, `${engine.name} ${fit} short bottom`);
        near(short.centerDelta, 0, 0.05, `${engine.name} ${fit} short center`);
        assert.ok(Math.abs(short.railHeight - tallRail) > 100, `${engine.name} ${fit} rail follows svh ${short.railHeight} vs ${tallRail}`);
        await context.close();
      }
    } finally {
      await browser?.close();
      server.close();
    }
  });

  test(`${engine.name}: Space activates the corner Back and does not scroll the page`, async () => {
    const { server, origin } = await serve();
    let browser;
    try {
      browser = await engine.launch();
      const context = await browser.newContext({ ...engine.phone, viewport: { width: 375, height: 812 } });
      const page = await context.newPage();
      await page.goto(`${origin}/page`);
      await page.evaluate(() => window.scrollTo(0, 400));
      await page.addScriptTag({
        content: `${toTopJs}
document.querySelector(".to-back")?.addEventListener("keydown", (event) => {
  if (cornerBackKeyAction(event, "down") === "prevent") event.preventDefault();
});
document.querySelector(".to-back")?.addEventListener("keyup", (event) => {
  const action = cornerBackKeyAction(event, "up");
  if (action === "ignore") return;
  event.preventDefault();
  if (action !== "activate") return;
  const link = event.currentTarget;
  if (link instanceof HTMLAnchorElement) location.assign(link.href);
});`,
      });
      await page.focus(".to-back");
      await page.keyboard.down(" ");
      const scrollY = await page.evaluate(() => window.scrollY);
      near(scrollY, 400, 1, `${engine.name} space keydown scroll`);
      await page.keyboard.up(" ");
      await page.waitForURL(/\/blog$/);
      assert.match(page.url(), /\/blog$/);
      await context.close();
    } finally {
      await browser?.close();
      server.close();
    }
  });

  test(`${engine.name}: a busy main thread still lands on the previous page`, async () => {
    const { server, origin } = await serve();
    let browser;
    try {
      browser = await engine.launch();
      const context = await browser.newContext({ ...engine.phone, viewport: { width: 375, height: 812 } });
      const page = await context.newPage();
      await page.goto(`${origin}/page`);
      await page.evaluate(() => {
        history.replaceState({}, "", "/");
        history.pushState({}, "", "/now");
        history.pushState({}, "", "/about");
        document.querySelector(".to-back")?.addEventListener("click", (event) => {
          event.preventDefault();
          history.go(-1);
        });
      });
      await page.click(".to-back");
      await page.evaluate(() => {
        const start = performance.now();
        while (performance.now() - start < 500) {
          /* block the traversal the way a busy WebKit main thread does */
        }
      });
      await page.waitForFunction(() => location.pathname === "/now");
      assert.equal(await page.evaluate(() => location.pathname), "/now");
      await context.close();
    } finally {
      await browser?.close();
      server.close();
    }
  });
}

function cornerPair(page) {
  return page.evaluate(() => {
    const back = document.querySelector(".to-back");
    const top = document.querySelector(".to-top");
    if (!(back instanceof HTMLElement) || !(top instanceof HTMLElement)) return null;
    const backRect = back.getBoundingClientRect();
    const topRect = top.getBoundingClientRect();
    const backStyle = getComputedStyle(back);
    const topStyle = getComputedStyle(top);
    return {
      bottomDelta: backRect.bottom - topRect.bottom,
      centerDelta: (backRect.top + backRect.bottom) / 2 - (topRect.top + topRect.bottom) / 2,
      backWidth: backRect.width,
      backHeight: backRect.height,
      topWidth: topRect.width,
      topHeight: topRect.height,
      backTranslate: backStyle.translate,
      topTranslate: topStyle.translate,
      backInset: Number.parseFloat(backStyle.insetBlockEnd),
      topInset: Number.parseFloat(topStyle.insetBlockEnd),
      backDisplay: backStyle.display,
    };
  });
}

for (const engine of engines) {
  test(`${engine.name}: both circles match on /blog/big-o-notation at 390x844`, async () => {
    const { server, origin } = await serve();
    let browser;
    try {
      browser = await engine.launch();
      for (const mode of ["safari", "standalone"]) {
        const context = await browser.newContext({ ...engine.phone, viewport: { width: 390, height: 844 }, colorScheme: "light" });
        const page = await context.newPage();
        await page.goto(`${origin}/blog/big-o-notation${mode === "safari" ? "?real=1" : ""}`);
        await page.addStyleTag({ content: "html{scrollbar-width:none}::-webkit-scrollbar{width:0;height:0}" });
        if (mode === "safari") {
          const hidden = await page.evaluate(() => getComputedStyle(document.querySelector(".to-back")).display);
          assert.equal(hidden, "none", `${engine.name} safari tab hides Back`);
          await page.addStyleTag({ content: ".to-back{display:inline-grid}" });
        }
        const tall = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight * 2.5);
        assert.equal(tall, true, `${engine.name} ${mode} post is long`);
        await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
        await page.waitForFunction(() => {
          const top = document.querySelector(".to-top");
          const back = document.querySelector(".to-back");
          if (!(top instanceof HTMLElement) || !(back instanceof HTMLElement)) return false;
          const topStyle = getComputedStyle(top);
          const backStyle = getComputedStyle(back);
          return (
            topStyle.visibility === "visible" &&
            Number.parseFloat(topStyle.opacity) >= 0.99 &&
            backStyle.display !== "none" &&
            backRectReady(back)
          );
          function backRectReady(node) {
            const rect = node.getBoundingClientRect();
            return rect.width > 40 && rect.height > 40;
          }
        });
        for (const inset of [0, 34]) {
          await page.evaluate((value) => {
            document.querySelector(".to-top-rail")?.style.setProperty("--to-corner-safe-bottom", `${value}px`);
          }, inset);
          await page.waitForFunction((value) => {
            const back = document.querySelector(".to-back");
            if (!(back instanceof HTMLElement)) return false;
            const insetEnd = Number.parseFloat(getComputedStyle(back).insetBlockEnd);
            return value === 0 ? insetEnd < 40 : insetEnd > 50;
          }, inset);
          const box = await cornerPair(page);
          assert.ok(box, `${engine.name} ${mode} inset ${inset}`);
          near(box.bottomDelta, 0, 1, `${engine.name} ${mode} inset ${inset} bottom`);
          near(box.centerDelta, 0, 1, `${engine.name} ${mode} inset ${inset} center`);
          near(box.backWidth, box.topWidth, 1, `${engine.name} ${mode} inset ${inset} width`);
          near(box.backHeight, box.topHeight, 1, `${engine.name} ${mode} inset ${inset} height`);
          near(box.backWidth, 44, 1, `${engine.name} ${mode} inset ${inset} back size`);
          near(box.topWidth, 44, 1, `${engine.name} ${mode} inset ${inset} top size`);
          near(box.backInset, box.topInset, 1, `${engine.name} ${mode} inset ${inset} inset`);
          assert.ok(box.backTranslate === "none" || box.backTranslate === "0px 0px", `${engine.name} back translate ${box.backTranslate}`);
          assert.ok(box.topTranslate === "none" || box.topTranslate === "0px 0px", `${engine.name} top translate ${box.topTranslate}`);
          const shot = process.env.SNICOL_CORNER_SHOT;
          if (shot && engine.name === "webkit" && mode === "standalone" && inset === 34) {
            mkdirSync(dirname(shot), { recursive: true });
            await page.screenshot({ path: shot, scale: "css" });
          }
        }
        await context.close();
      }
    } finally {
      await browser?.close();
      server.close();
    }
  });
}
