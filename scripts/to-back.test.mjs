import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium, devices, webkit } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const toTopCss = readFileSync(new URL("../packages/ui/src/styles/to-top.css", import.meta.url), "utf8");

// No engine can emulate display-mode, so the fixture swaps the query for an always-true one. The query text is asserted separately.
const standaloneQuery = "(display-mode: standalone)";

const menu = `<nav class="site-shell-menu" aria-label="Site menu" hidden><ul><li><a href="/blog">Blog</a></li></ul></nav>`;
function pageHtml(spacerScreens, real) {
  return `<!doctype html><html lang="en"><head>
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
    <button aria-label="Back" class="to-back" type="button"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M19 12H5M10.5 17.5 5 12l5.5-5.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></button>
    <a aria-label="Back to top" class="to-top" href="#top"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></a>
  </div></div>
</div></body></html>`;
}

const types = new Map([[".css", "text/css"]]);
function serve() {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/page") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(pageHtml(3, url.searchParams.get("real") === "1"));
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
  assert.match(toTopCss, /\.to-back \{[^}]*inset-block-end:\s*calc\(var\(--site-frame-pad\) \+ var\(--to-top-glyph-inset\)\);/);
  const block = toTopCss.slice(toTopCss.indexOf(".to-back {"), toTopCss.indexOf("@supports (animation-timeline: scroll()) {"));
  assert.doesNotMatch(block, /env\(safe-area-inset-bottom/);
  assert.doesNotMatch(block, /animation|will-change|backdrop-filter|filter:|translate:/);
  assert.match(toTopCss, /:is\(\.to-top, \.to-back\) \{\s*animation:\s*none;\s*opacity:\s*0;\s*visibility:\s*hidden;\s*pointer-events:\s*none;/);
});

for (const engine of engines) {
  test(`${engine.name}: regular browser renders nothing, standalone and iOS fallback render the circle`, async () => {
    const { server, origin } = await serve();
    const browser = await engine.launch();
    try {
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

      // 4. Desktop-class pointer: standalone query true, no coarse pointer, still hidden.
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      await page.goto(`${origin}/page`);
      const desktop = await read(page);
      assert.equal(desktop?.display, "none", `${engine.name} desktop standalone is hidden`);
      await context.close();

      // 5. Reduced motion: no transition.
      const reducedContext = await browser.newContext({ ...engine.phone, viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });
      const reducedPage = await reducedContext.newPage();
      await reducedPage.goto(`${origin}/page`);
      const reduced = await read(reducedPage);
      assert.equal(reduced?.transition, "0s");
      await reducedContext.close();
    } finally {
      await browser.close();
      server.close();
    }
  });
}
