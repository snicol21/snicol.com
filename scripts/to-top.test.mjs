import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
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
  menuGroup("Writing", ["Blog"]),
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
            <button class="site-shell-icon-button site-shell-menu-button" type="button" aria-label="Open menu"></button>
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
    if (url.pathname === "/") {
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

async function readButton(page) {
  return page.evaluate(() => {
    const button = document.querySelector(".to-top");
    const menu = document.querySelector(".site-shell-menu-button");
    if (!(button instanceof HTMLElement) || !(menu instanceof HTMLElement)) return null;
    const style = getComputedStyle(button);
    const rect = button.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const probe = document.createElement("div");
    probe.style.color = "var(--ring)";
    document.body.append(probe);
    const ring = getComputedStyle(probe).color;
    probe.remove();
    return {
      delta: rect.right - menuRect.right,
      width: rect.width,
      height: rect.height,
      bottomGap: window.innerHeight - rect.bottom,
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
    };
  });
}

function hidden(box) {
  return box.visibility === "hidden" || box.opacity < 0.05;
}

function shown(box) {
  return box.visibility === "visible" && box.opacity >= 0.99;
}

const widths = [375, 768, 800, 801, 1280, 1440];
const themes = ["light", "dark"];
const shots = process.env.SNICOL_TO_TOP_SHOTS;

test("back to top lines up with the menu button and follows two screens of scroll", async () => {
  if (shots) mkdirSync(shots, { recursive: true });
  const { server, origin } = await serve();
  const pageErrors = [];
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
          assert.ok(Math.abs(box.delta) <= 0.5, `${engine.name} ${theme} ${width} delta ${box.delta}`);
          assert.ok(Math.abs(box.width - 44) <= 0.5, `${engine.name} ${theme} ${width} width ${box.width}`);
          assert.ok(Math.abs(box.height - 44) <= 0.5, `${engine.name} ${theme} ${width} height ${box.height}`);
          assert.ok(box.bottomGap >= 15.5, `${engine.name} ${theme} ${width} bottom gap ${box.bottomGap}`);
          assert.ok(box.scrollWidth <= box.clientWidth + 1, `${engine.name} ${theme} ${width} horizontal scroll`);
          assert.equal(box.label, "Back to top");
          assert.equal(box.last, "to-top-rail");
          console.log(`${engine.name} ${theme} ${width} delta=${box.delta.toFixed(2)} gap=${box.bottomGap.toFixed(2)} bar=${box.scrollbar}`);
          const keepShot = theme === "light" || width === 375 || width === 1280 || width === 1440;
          if (shots && engine.name === "chromium" && keepShot && width !== 800 && width !== 801) {
            await page.screenshot({ path: join(shots, `${width}-${theme}.png`) });
          }
        }
      }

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
      assert.ok(reduced && reduced.bottomGap >= 15.5, `${engine.name} reduced gap ${reduced?.bottomGap}`);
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
            assert.ok(Math.abs(scrolled.delta) <= 0.5, `${engine.name} scrollbar ${theme} ${width} delta ${scrolled.delta} bar ${scrolled.scrollbar}`);
            console.log(`${engine.name} scrollbar ${theme} ${width} delta=${scrolled.delta.toFixed(2)} bar=${scrolled.scrollbar}`);
          } else {
            console.log(`${engine.name} scrollbar ${theme} ${width} overlay bar=${scrolled.scrollbar} delta=${scrolled.delta.toFixed(2)}`);
            assert.ok(Math.abs(scrolled.delta) <= 0.5, `${engine.name} overlay ${theme} ${width} delta ${scrolled.delta}`);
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
      } finally {
        await browser.close();
      }
    }
  } finally {
    await close(server);
  }
  assert.deepEqual(pageErrors, []);
});
