import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const require = createRequire(new URL("../packages/ui/package.json", import.meta.url));
const { ModuleKind, ScriptTarget, transpileModule } = require("typescript");
const behavior = transpileModule(readFileSync(new URL("../packages/ui/src/to-top.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
}).outputText;
const toTopSource = readFileSync(new URL("../packages/ui/src/styles/to-top.css", import.meta.url), "utf8");

function fallbackCss(source) {
  return source
    .replace("@supports not (animation-timeline: scroll())", "@supports (display: block)")
    .replace("@supports (animation-timeline: scroll())", "@supports (animation-timeline: not-supported())");
}

function menuGroup(label, items) {
  const links = items.map((item) => `<li><a href="/${item.toLowerCase()}">${item}</a></li>`).join("");
  return `<div class="site-shell-menu-group" role="group"><p class="site-shell-menu-heading">${label}</p><ul>${links}</ul></div>`;
}

const menu = [
  `<p class="site-shell-menu-mark" aria-hidden="true"><span class="site-shell-mark"><span class="site-shell-wordmark-s">s</span><span class="site-shell-wordmark-n">n</span><span class="site-shell-wordmark-icol">icol</span><span class="site-shell-wordmark-com">.com</span></span></p>`,
  menuGroup("Writing", ["Blog", "Today I Learned"]),
  menuGroup("Work", ["Portfolio", "Design", "CLI"]),
  menuGroup("About me", ["About", "Now", "Resume"]),
  menuGroup("Account", ["Sign in"]),
].join("");

function pageHtml(fallback) {
  const script = fallback
    ? `<script>const nativeSupports=CSS.supports.bind(CSS);CSS.supports=(query)=>String(query).includes("animation-timeline")?false:nativeSupports(query);</script>`
    : "";
  return `<!doctype html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/site-shell.css" />
    <link rel="stylesheet" href="${fallback ? "/to-top-fallback.css" : "/packages/ui/src/styles/to-top.css"}" />
    <style>html,body{margin:0;scroll-behavior:auto}#spacer{display:block}</style>
  </head>
  <body>
    <div class="site-shell" id="top" tabindex="-1">
      <a class="site-shell-skip" href="#main-content">Skip to content</a>
      <header class="site-shell-bar">
        <div class="site-frame">
          <div class="site-shell-brand"><a class="site-shell-wordmark" href="/">snicol.com</a></div>
          <div class="site-shell-tools">
            <button class="site-shell-icon-button site-shell-theme-toggle" type="button" aria-label="Switch to dark theme"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.4" fill="currentColor"/></svg></button>
            <button class="site-shell-icon-button site-shell-menu-button" type="button" aria-label="Open menu"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M3 8h10M3 11.5h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
            <nav class="site-shell-menu" aria-label="Site menu" hidden>${menu}</nav>
          </div>
        </div>
      </header>
      <div class="site-shell-main" id="main-content" tabindex="-1"><div class="site-frame"><div id="spacer"></div></div></div>
      <div class="to-top-rail"><div class="site-frame"><a class="to-top" href="#top" aria-label="Back to top"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a></div></div>
    </div>
    ${script}
    <script type="module">${behavior}\nbindToTop(document);</script>
  </body>
</html>`;
}

const types = new Map([
  [".css", "text/css"],
  [".js", "text/javascript"],
]);

function serve() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/" || url.pathname === "/portfolio" || url.pathname === "/design" || url.pathname === "/blog") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(pageHtml(url.searchParams.get("fallback") === "1"));
      return;
    }
    if (url.pathname === "/to-top-fallback.css") {
      response.writeHead(200, { "content-type": "text/css; charset=utf-8" });
      response.end(fallbackCss(toTopSource));
      return;
    }
    const relative = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, "");
    if (relative.startsWith("..") || relative.includes(`..${sep}`)) {
      response.writeHead(403);
      response.end();
      return;
    }
    const path = join(root, relative);
    if (path !== root && !path.startsWith(root.endsWith(sep) ? root : root + sep)) {
      response.writeHead(403);
      response.end();
      return;
    }
    try {
      const body = readFileSync(path);
      response.writeHead(200, { "content-type": types.get(extname(path)) ?? "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("to-top fixture has no port");
      resolve({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function setPages(page, viewports) {
  await page.evaluate((count) => {
    const spacer = document.querySelector("#spacer");
    if (!(spacer instanceof HTMLElement)) return;
    spacer.style.height = `${count * window.innerHeight}px`;
  }, viewports);
}

function near(actual, expected, tolerance, label) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected} ± ${tolerance}, got ${actual}`);
}

function expectedPlacement(viewportWidth, railWidth) {
  const pad = viewportWidth <= 800 ? 16 : 24;
  const frame = Math.min(railWidth, 1120);
  const side = (railWidth - frame) / 2;
  return { right: side + pad + 10.75, bottom: pad + 10.75, pad, menu: side + pad };
}

function clearance(radius, gap) {
  return radius - (Math.SQRT2 * (radius - 22 - gap) + 22);
}

async function readButton(page) {
  return page.evaluate(async () => {
    const button = document.querySelector(".to-top");
    const menu = document.querySelector(".site-shell-menu-button");
    const rail = document.querySelector(".to-top-rail");
    const barFrame = document.querySelector(".site-shell-bar .site-frame");
    if (!(button instanceof HTMLElement) || !(menu instanceof HTMLElement) || !(rail instanceof HTMLElement)) return null;
    const style = getComputedStyle(button);
    const rect = button.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const railRect = rail.getBoundingClientRect();
    const frameStyle = barFrame instanceof HTMLElement ? getComputedStyle(barFrame) : null;
    const svhProbe = document.createElement("div");
    svhProbe.style.cssText = "position:absolute;visibility:hidden;block-size:100svh;inline-size:0";
    document.body.append(svhProbe);
    const svh = svhProbe.getBoundingClientRect().height;
    svhProbe.remove();
    const probe = document.createElement("div");
    probe.style.color = "var(--ring)";
    document.body.append(probe);
    const ring = getComputedStyle(probe).color;
    probe.remove();
    let specifiedBlock = "";
    let specifiedInline = "";
    let railInset = "";
    let railBlock = "";
    for (const sheet of document.styleSheets) {
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const rule of rules) {
        if (!("selectorText" in rule) || !("style" in rule)) continue;
        const selector = rule.selectorText.replace(/\s+/g, "");
        if (selector === ".to-top" && rule.style.getPropertyValue("inset-inline-end")) {
          specifiedInline = rule.style.getPropertyValue("inset-inline-end");
        }
        if ((selector === ".to-top" || selector === ".to-top,.to-back") && rule.style.getPropertyValue("inset-block-end")) {
          specifiedBlock = rule.style.getPropertyValue("inset-block-end");
        }
        if (rule.selectorText === ".to-top-rail" && rule.style.getPropertyValue("block-size")) {
          railInset = rule.style.getPropertyValue("inset");
          railBlock = rule.style.getPropertyValue("block-size");
        }
      }
    }
    let inkRight = null;
    const svg = menu.querySelector("svg");
    if (svg instanceof SVGElement && svg.getBoundingClientRect().width > 0) {
      const scale = 8;
      const svgRect = svg.getBoundingClientRect();
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(svgRect.width * scale));
      canvas.height = Math.max(1, Math.round(svgRect.height * scale));
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (context) {
        const clone = svg.cloneNode(true);
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clone.setAttribute("width", String(canvas.width));
        clone.setAttribute("height", String(canvas.height));
        for (const node of clone.querySelectorAll("[stroke]")) node.setAttribute("stroke", "#000");
        const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        try {
          const image = new Image();
          image.src = url;
          await image.decode();
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
          let maxX = -1;
          for (let y = 0; y < canvas.height; y += 1) {
            const row = y * canvas.width;
            for (let x = canvas.width - 1; x >= 0; x -= 1) {
              if (pixels.data[(row + x) * 4 + 3] >= 128) {
                if (x > maxX) maxX = x;
                break;
              }
            }
          }
          if (maxX >= 0) inkRight = svgRect.left + (maxX + 1) / scale;
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    }
    return {
      delta: rect.right - menuRect.right,
      inkDelta: inkRight === null ? null : rect.right - inkRight,
      width: rect.width,
      height: rect.height,
      top: rect.top,
      bottom: rect.bottom,
      rightGap: railRect.right - rect.right,
      bottomGap: railRect.bottom - rect.bottom,
      opacity: Number.parseFloat(style.opacity),
      visibility: style.visibility,
      pointerEvents: style.pointerEvents,
      transform: style.transform,
      outlineWidth: style.outlineWidth,
      outlineStyle: style.outlineStyle,
      outlineOffset: style.outlineOffset,
      outlineColor: style.outlineColor,
      ring,
      shown: button.getAttribute("data-shown"),
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollbar: window.innerWidth - document.documentElement.clientWidth,
      label: button.getAttribute("aria-label"),
      last: document.querySelector(".site-shell")?.lastElementChild?.className ?? "",
      railHeight: rail.clientHeight,
      railWidth: railRect.width,
      svh,
      viewport: window.innerHeight,
      padLeft: frameStyle ? Number.parseFloat(frameStyle.paddingLeft) : null,
      padRight: frameStyle ? Number.parseFloat(frameStyle.paddingRight) : null,
      menuRightGap: railRect.right - menuRect.right,
      specifiedBlock,
      specifiedInline,
      railInset,
      railBlock,
    };
  });
}

function hidden(box) {
  return box.visibility === "hidden" || box.opacity < 0.05;
}

function shown(box) {
  return box.visibility === "visible" && box.opacity >= 0.99;
}

const widths = [375, 390, 393, 768, 800, 801, 1280, 1440];
const themes = ["light", "dark"];
const shots = process.env.SNICOL_TO_TOP_SHOTS;

test("corner clearance stays at least 20 pt on a 62 pt radius", () => {
  const at62 = clearance(62, 26.75);
  const at55 = clearance(55, 26.75);
  assert.ok(at62 >= 20, `R 62 clearance ${at62}`);
  assert.ok(at55 >= 24, `R 55 clearance ${at55}`);
  console.log(`clearance R62=${at62.toFixed(2)} R55=${at55.toFixed(2)}`);
});

test("back to top lines up with the menu button and follows two screens of scroll", async () => {
  if (shots) mkdirSync(shots, { recursive: true });
  const { server, origin } = await serve();
  const pageErrors = [];
  const glyph = [];
  try {
    const engines = [
      { name: "chromium", launch: () => chromium.launch() },
      { name: "webkit", launch: () => webkit.launch() },
    ];
    for (const engine of engines) {
      const browser = await engine.launch();
      let page;
      try {
      page = await browser.newPage();
      page.on("pageerror", (error) => pageErrors.push(`${engine.name} ${error.message}`));
      await page.goto(origin, { waitUntil: "networkidle" });
      const quietBar = await page.addStyleTag({
        content: "html{scrollbar-width:none}::-webkit-scrollbar{width:0;height:0}",
      });
      const supports = await page.evaluate(() => CSS.supports("animation-timeline: scroll()"));
      console.log(`${engine.name} scroll timeline ${supports}`);
      for (const theme of themes) {
        await page.evaluate((value) => {
          document.documentElement.dataset.theme = value;
        }, theme);
        for (const width of widths) {
          await page.setViewportSize({ width, height: 800 });
          await setPages(page, 4);
          await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
          await page.waitForFunction(() => {
            const button = document.querySelector(".to-top");
            if (!(button instanceof HTMLElement)) return false;
            const style = getComputedStyle(button);
            return style.visibility === "visible" && Number.parseFloat(style.opacity) >= 0.99;
          });
          const box = await readButton(page);
          assert.ok(box, `${engine.name} ${theme} ${width} missing button`);
          const expect = expectedPlacement(width, box.railWidth);
          near(box.rightGap, expect.right, 0.5, `${engine.name} ${theme} ${width} right gap`);
          near(box.bottomGap, expect.bottom, 0.5, `${engine.name} ${theme} ${width} bottom gap`);
          near(box.inkDelta, 0, 0.5, `${engine.name} ${theme} ${width} ink delta`);
          near(box.delta, -10.75, 0.5, `${engine.name} ${theme} ${width} box delta`);
          if (width === 375 || width === 1280) {
            near(box.delta, -10.75, 0.05, `${engine.name} ${theme} ${width} glyph alignment`);
            glyph.push({ engine: engine.name, theme, width, deltaPx: box.delta + 10.75 });
          }
          near(box.menuRightGap, expect.menu, 0.5, `${engine.name} ${theme} ${width} menu gap`);
          near(box.padLeft, expect.pad, 0.5, `${engine.name} ${theme} ${width} pad left`);
          near(box.padRight, expect.pad, 0.5, `${engine.name} ${theme} ${width} pad right`);
          near(box.railHeight, box.viewport, 1, `${engine.name} ${theme} ${width} rail height`);
          near(box.svh, box.viewport, 1, `${engine.name} ${theme} ${width} svh`);
          assert.ok(Math.abs(box.width - 44) <= 0.5, `${engine.name} ${theme} ${width} width ${box.width}`);
          assert.ok(Math.abs(box.height - 44) <= 0.5, `${engine.name} ${theme} ${width} height ${box.height}`);
          assert.ok(box.scrollWidth <= box.clientWidth + 1, `${engine.name} ${theme} ${width} horizontal scroll`);
          assert.doesNotMatch(box.specifiedBlock, /env\(/, `${engine.name} bottom offset ${box.specifiedBlock}`);
          assert.match(box.specifiedInline, /safe-area-inset-right/);
          assert.doesNotMatch(box.specifiedInline, /safe-area-inset-(bottom|left)/);
          assert.equal(box.railBlock, "100svh");
          assert.match(box.railInset, /^0(px)? 0(px)? auto$/);
          assert.equal(box.label, "Back to top");
          assert.equal(box.last, "to-top-rail");
          console.log(
            `${engine.name} ${theme} ${width} right=${box.rightGap.toFixed(2)} bottom=${box.bottomGap.toFixed(2)} ink=${box.inkDelta?.toFixed(2)} rail=${box.railHeight.toFixed(0)} bar=${box.scrollbar}`,
          );
          const keepShot = theme === "light" || width === 375 || width === 1280 || width === 1440;
          if (shots && engine.name === "chromium" && keepShot && width !== 800 && width !== 801) {
            await page.screenshot({ path: join(shots, `${width}-${theme}.png`) });
          }
        }
      }

      async function showButton() {
        await setPages(page, 4);
        await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
        await page.waitForFunction(() => {
          const button = document.querySelector(".to-top");
          if (!(button instanceof HTMLElement)) return false;
          const style = getComputedStyle(button);
          return style.visibility === "visible" && Number.parseFloat(style.opacity) >= 0.99;
        });
      }

      for (const theme of themes) {
        await page.evaluate((value) => {
          document.documentElement.dataset.theme = value;
        }, theme);
        await page.setViewportSize({ width: 852, height: 393 });
        const envStyle = await page.addStyleTag({
          content:
            ".site-frame{padding-inline:max(var(--site-frame-pad), 59px) max(var(--site-frame-pad), 59px)}.to-top{inset-inline-end:calc(max(var(--site-frame-pad), 59px) + var(--to-top-glyph-inset))}",
        });
        await showButton();
        const landscape = await readButton(page);
        assert.ok(landscape, `${engine.name} ${theme} landscape`);
        near(landscape.rightGap, 69.75, 0.5, `${engine.name} ${theme} landscape right`);
        near(landscape.bottomGap, 34.75, 0.5, `${engine.name} ${theme} landscape bottom`);
        near(landscape.inkDelta, 0, 0.5, `${engine.name} ${theme} landscape ink`);
        near(landscape.menuRightGap, 59, 0.5, `${engine.name} ${theme} landscape menu`);
        assert.ok(landscape.scrollWidth <= landscape.clientWidth + 1, `${engine.name} ${theme} landscape scroll`);
        await envStyle.evaluate((node) => node.remove());
        console.log(
          `${engine.name} ${theme} landscape right=${landscape.rightGap.toFixed(2)} bottom=${landscape.bottomGap.toFixed(2)} ink=${landscape.inkDelta?.toFixed(2)}`,
        );
      }

      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, "light");
      await page.setViewportSize({ width: 390, height: 844 });
      await showButton();
      const pinnedFrom = await readButton(page);
      assert.ok(pinnedFrom, `${engine.name} svh start`);
      near(pinnedFrom.railHeight, pinnedFrom.viewport, 1, `${engine.name} rail tracks the viewport`);
      await page.setViewportSize({ width: 390, height: 754 });
      await showButton();
      const moved = await readButton(page);
      assert.ok(moved, `${engine.name} svh shrink`);
      near(moved.railHeight, moved.viewport, 1, `${engine.name} shrunk rail`);
      near(pinnedFrom.bottom - moved.bottom, 90, 1, `${engine.name} unpinned toolbar move`);
      await page.setViewportSize({ width: 390, height: 844 });
      await showButton();
      const heldFrom = await readButton(page);
      const pin = await page.addStyleTag({
        content: `.to-top-rail{block-size:${heldFrom.svh}px !important}`,
      });
      await page.setViewportSize({ width: 390, height: 754 });
      const held = await readButton(page);
      assert.ok(heldFrom && held, `${engine.name} pinned svh`);
      near(held.top, heldFrom.top, 0.5, `${engine.name} pinned top`);
      near(held.bottom, heldFrom.bottom, 0.5, `${engine.name} pinned bottom`);
      await pin.evaluate((node) => node.remove());
      console.log(
        `${engine.name} svh pin top ${heldFrom.top.toFixed(2)} -> ${held.top.toFixed(2)} bottom ${heldFrom.bottom.toFixed(2)} -> ${held.bottom.toFixed(2)}`,
      );

      await quietBar.evaluate((node) => node.remove());
      const appPaths = ["/", "/portfolio", "/design", "/blog"];
      for (const width of [375, 390, 768, 1280, 1440]) {
        const rows = [];
        for (const path of appPaths) {
          await page.goto(`${origin}${path}`, { waitUntil: "networkidle" });
          await page.setViewportSize({ width, height: 800 });
          await showButton();
          const row = await readButton(page);
          assert.ok(row, `${engine.name} ${path} ${width}`);
          rows.push(row);
        }
        const home = rows[0];
        for (const [index, row] of rows.entries()) {
          near(row.rightGap, home.rightGap, 0.5, `${engine.name} ${appPaths[index]} right vs home ${width}`);
          near(row.bottomGap, home.bottomGap, 0.5, `${engine.name} ${appPaths[index]} bottom vs home ${width}`);
          near(row.railHeight, home.railHeight, 1, `${engine.name} ${appPaths[index]} rail vs home ${width}`);
        }
        console.log(`${engine.name} apps ${width} right=${home.rightGap.toFixed(2)} bottom=${home.bottomGap.toFixed(2)} rail=${home.railHeight.toFixed(0)}`);
      }

      await page.goto(origin, { waitUntil: "networkidle" });
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "light";
      });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "light";
      });
      await setPages(page, 4);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => {
        window.__cls = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) window.__cls += entry.value;
          }
        }).observe({ type: "layout-shift", buffered: false });
      });
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".to-top")).visibility === "visible");
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const cls = await page.evaluate(() => window.__cls);
      assert.equal(cls, 0, `${engine.name} CLS ${cls}`);

      await setPages(page, 1);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const short = await readButton(page);
      assert.ok(short && hidden(short), `${engine.name} short page is visible ${short?.visibility} ${short?.opacity} scroll ${await page.evaluate(() => window.scrollY)}`);

      await setPages(page, 4);
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".to-top")).visibility === "visible");
      await page.getByRole("link", { name: "Back to top" }).click();
      await page.waitForFunction(() => window.scrollY < 1);
      const landed = await page.evaluate(() => ({
        hash: location.hash,
        id: document.activeElement instanceof HTMLElement ? document.activeElement.id : "",
      }));
      assert.equal(landed.hash, "", `${engine.name} wrote a hash`);
      assert.equal(landed.id, "top", `${engine.name} focus stayed on ${landed.id}`);
      await page.keyboard.press("Tab");
      const next = await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.textContent : ""));
      assert.equal(next?.trim(), "Skip to content", `${engine.name} next tab was ${next}`);

      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".to-top")).visibility === "visible");
      await page.locator(".site-shell-menu-button").focus();
      await page.keyboard.press("Tab");
      const ringTarget = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
      assert.equal(ringTarget, "Back to top", `${engine.name} tab landed on ${ringTarget}`);
      const ring = await readButton(page);
      assert.equal(ring?.outlineWidth, "2px", `${engine.name} outline ${ring?.outlineWidth}`);
      assert.equal(ring?.outlineStyle, "solid");
      assert.equal(ring?.outlineOffset, "3px");
      assert.equal(ring?.outlineColor, ring?.ring, `${engine.name} light ring ${ring?.outlineColor}`);
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "dark";
      });
      await page.locator(".site-shell-menu-button").focus();
      await page.keyboard.press("Tab");
      const darkRing = await readButton(page);
      assert.equal(darkRing?.outlineColor, darkRing?.ring, `${engine.name} dark ring ${darkRing?.outlineColor}`);
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "light";
      });

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".to-top")).visibility === "visible");
      const reduced = await readButton(page);
      assert.equal(reduced?.transform, "none", `${engine.name} reduced rise ${reduced?.transform}`);
      assert.ok(reduced, `${engine.name} reduced reading`);
      near(reduced.bottomGap, 34.75, 0.5, `${engine.name} reduced gap`);
      const reducedBox = await page.locator(".to-top").boundingBox();
      assert.ok(reducedBox, `${engine.name} reduced press target`);
      await page.mouse.move(reducedBox.x + reducedBox.width / 2, reducedBox.y + reducedBox.height / 2);
      await page.mouse.down();
      const pressedReduced = await page.evaluate(() => getComputedStyle(document.querySelector(".to-top")).transform);
      await page.mouse.up();
      assert.equal(pressedReduced, "none", `${engine.name} reduced press ${pressedReduced}`);
      await page.waitForFunction(() => window.scrollY < 1);

      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
      await page.waitForFunction(() => {
        const style = getComputedStyle(document.querySelector(".to-top"));
        return style.visibility === "visible" && Number.parseFloat(style.opacity) >= 0.99;
      });
      const pressBox = await page.locator(".to-top").boundingBox();
      assert.ok(pressBox, `${engine.name} press target`);
      await page.mouse.move(pressBox.x + pressBox.width / 2, pressBox.y + pressBox.height / 2);
      await page.mouse.down();
      // The press eases over 34ms and stays at identity until the first frame. Wait for the scale instead of a fixed sleep.
      await page.waitForFunction(() => {
        const button = document.querySelector(".to-top");
        if (!(button instanceof HTMLElement) || !button.matches(":active")) return false;
        return /matrix\(0\.97/.test(getComputedStyle(button).transform);
      });
      const pressed = await page.evaluate(() => {
        const button = document.querySelector(".to-top");
        if (!(button instanceof HTMLElement)) return { transform: "missing", active: false };
        return { transform: getComputedStyle(button).transform, active: button.matches(":active") };
      });
      await page.mouse.up();
      assert.equal(pressed.active, true, `${engine.name} press was not :active`);
      assert.match(pressed.transform, /matrix\(0\.97/, `${engine.name} press ${pressed.transform}`);

      await page.setViewportSize({ width: 375, height: 667 });
      await setPages(page, 4);
      await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".to-top")).visibility === "visible");
      await page.evaluate(() => {
        const menu = document.querySelector(".site-shell-menu");
        if (menu instanceof HTMLElement) menu.hidden = false;
      });
      const cover = await page.evaluate(() => {
        const button = document.querySelector(".to-top");
        if (!(button instanceof HTMLElement)) return { uncovered: 1, total: 0 };
        const rect = button.getBoundingClientRect();
        const menu = document.querySelector(".site-shell-menu");
        const menuRect = menu instanceof HTMLElement ? menu.getBoundingClientRect() : null;
        let uncovered = 0;
        let total = 0;
        for (let y = rect.top + 2; y < rect.bottom - 2; y += 6) {
          for (let x = rect.left + 2; x < rect.right - 2; x += 6) {
            total += 1;
            const hit = document.elementFromPoint(x, y);
            if (hit === button || (hit instanceof Node && button.contains(hit))) uncovered += 1;
          }
        }
        const overlaps = menuRect !== null && menuRect.bottom > rect.top + 1 && menuRect.top < rect.bottom - 1 && menuRect.left < rect.right && menuRect.right > rect.left;
        return { uncovered, total, overlaps, menuBottom: menuRect?.bottom ?? null, top: rect.top, bottom: rect.bottom };
      });
      assert.equal(cover.overlaps, true, `${engine.name} menu does not reach the button (menu ${cover.menuBottom} button ${cover.top}-${cover.bottom})`);
      assert.equal(cover.uncovered, 0, `${engine.name} menu left ${cover.uncovered}/${cover.total} taps open`);
      if (shots && engine.name === "chromium") {
        await page.screenshot({ path: join(shots, "375-menu.png") });
      }
      await page.evaluate(() => {
        const menu = document.querySelector(".site-shell-menu");
        if (menu instanceof HTMLElement) menu.hidden = true;
      });

      await page.emulateMedia({ media: "print" });
      const printed = await page.evaluate(() => getComputedStyle(document.querySelector(".to-top-rail")).display);
      assert.equal(printed, "none", `${engine.name} print ${printed}`);
      await page.emulateMedia({ media: "screen" });

      await page.emulateMedia({ forcedColors: "active" });
      const forced = await page.evaluate(() => {
        const style = getComputedStyle(document.querySelector(".to-top"));
        return { border: style.borderTopColor, color: style.color, shadow: style.boxShadow };
      });
      assert.notEqual(forced.border, "rgba(0, 0, 0, 0)", `${engine.name} forced border`);
      assert.notEqual(forced.color, "rgba(0, 0, 0, 0)", `${engine.name} forced icon`);
      assert.equal(forced.shadow, "none", `${engine.name} forced shadow ${forced.shadow}`);
      await page.emulateMedia({ forcedColors: "none" });

      await page.setViewportSize({ width: 1280, height: 800 });
      await page.addStyleTag({ content: "html{overflow-y:scroll}::-webkit-scrollbar{width:15px;height:15px}" });
      await setPages(page, 4);
      for (const width of [1280, 1440]) {
        for (const theme of themes) {
          await page.setViewportSize({ width, height: 800 });
          await page.evaluate((value) => {
            document.documentElement.dataset.theme = value;
          }, theme);
          await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2 + 80));
          await page.waitForFunction(() => getComputedStyle(document.querySelector(".to-top")).visibility === "visible");
          const scrolled = await readButton(page);
          assert.ok(scrolled, `${engine.name} scrollbar ${theme} ${width}`);
          if (scrolled.scrollbar >= 10) {
            near(scrolled.delta, -10.75, 0.5, `${engine.name} scrollbar ${theme} ${width} delta bar ${scrolled.scrollbar}`);
            console.log(`${engine.name} scrollbar ${theme} ${width} delta=${scrolled.delta.toFixed(2)} bar=${scrolled.scrollbar}`);
          } else {
            console.log(`${engine.name} scrollbar ${theme} ${width} overlay bar=${scrolled.scrollbar} delta=${scrolled.delta.toFixed(2)}`);
            near(scrolled.delta, -10.75, 0.5, `${engine.name} overlay ${theme} ${width} delta`);
          }
        }
      }

      await page.goto(`${origin}/?fallback=1`, { waitUntil: "networkidle" });
      await page.setViewportSize({ width: 1280, height: 660 });
      await setPages(page, 4);
      const fallbackSupports = await page.evaluate(() => CSS.supports("animation-timeline: scroll()"));
      assert.equal(fallbackSupports, false, `${engine.name} fallback stub still reports support`);
      const screenHeight = await page.evaluate(() => window.innerHeight);
      const at = async (y) => {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForFunction(
          (top) => {
            const button = document.querySelector(".to-top");
            if (!(button instanceof HTMLElement)) return false;
            const expectShown = top >= 2 * window.innerHeight;
            return (button.getAttribute("data-shown") === "true") === expectShown;
          },
          y,
          { timeout: 2000 },
        );
        return readButton(page);
      };
      const above = await at(0);
      const almost = await at(screenHeight * 2 - 1);
      const reached = await at(screenHeight * 2);
      const back = await at(0);
      assert.ok(above && hidden(above), `${engine.name} fallback visible at 0`);
      assert.notEqual(above.shown, "true");
      assert.ok(almost && hidden(almost), `${engine.name} fallback visible at ${screenHeight * 2 - 1}`);
      assert.notEqual(almost.shown, "true");
      assert.ok(reached && shown(reached), `${engine.name} fallback hidden at ${screenHeight * 2} ${reached?.visibility} ${reached?.opacity}`);
      assert.equal(reached.shown, "true");
      assert.equal(reached.pointerEvents, "auto");
      assert.ok(back && hidden(back), `${engine.name} fallback stayed visible after returning`);
      assert.equal(back.shown, "false", `${engine.name} fallback attribute ${back.shown}`);
      console.log(`${engine.name} fallback 0 and one pixel under hidden, two screens shown`);
      const railPin = await page.addStyleTag({ content: ".to-top-rail{block-size:400px !important}" });
      const railUnit = await page.evaluate(() => {
        const rail = document.querySelector(".to-top-rail");
        return rail instanceof HTMLElement ? rail.clientHeight : 0;
      });
      assert.ok(Math.abs(railUnit - 400) <= 1, `${engine.name} pinned rail ${railUnit}`);
      assert.ok(Math.abs(screenHeight - railUnit) > 50, `${engine.name} rail matched innerHeight ${screenHeight}`);
      const atRail = async (y) => {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForFunction(
          (top) => {
            const button = document.querySelector(".to-top");
            const rail = document.querySelector(".to-top-rail");
            if (!(button instanceof HTMLElement) || !(rail instanceof HTMLElement)) return false;
            const expectShown = top >= 2 * rail.clientHeight;
            return (button.getAttribute("data-shown") === "true") === expectShown;
          },
          y,
          { timeout: 2000 },
        );
        return readButton(page);
      };
      const underRail = await atRail(railUnit * 2 - 1);
      const onRail = await atRail(railUnit * 2);
      assert.ok(underRail && hidden(underRail), `${engine.name} fallback visible under 2 x rail`);
      assert.notEqual(underRail.shown, "true");
      assert.ok(onRail && shown(onRail), `${engine.name} fallback hidden at 2 x rail ${onRail?.visibility}`);
      assert.equal(onRail.shown, "true");
      await railPin.evaluate((node) => node.remove());
      console.log(`${engine.name} fallback flips at 2 x rail ${railUnit}, not innerHeight ${screenHeight}`);
      } finally {
        await browser.close();
      }
    }
  } finally {
    await close(server);
  }
  if (process.env.SNICOL_TAP_MEASURE) writeFileSync("/tmp/glyph-measure.json", JSON.stringify(glyph));
  assert.deepEqual(pageErrors, []);
});
