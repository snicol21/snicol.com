import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium, webkit } from "playwright";
import sharp from "sharp";

const root = new URL("..", import.meta.url).pathname;
const shellPath = new URL("../packages/ui/src/styles/site-shell.css", import.meta.url);
const portfolioPath = new URL("../apps/portfolio/src/app/globals.css", import.meta.url);
const toTopPath = new URL("../packages/ui/src/styles/to-top.css", import.meta.url);

test("to-top.css keeps the glyph inset and the tap target block has no env()", () => {
  const toTop = readFileSync(toTopPath, "utf8");
  assert.match(toTop, /--to-top-glyph-inset:\s*10\.75px/);
  const shell = readFileSync(shellPath, "utf8");
  const tapAt = shell.indexOf("/* Tap targets.");
  assert.ok(tapAt > 0, "site-shell.css has no tap target block");
  const tapBlock = shell.slice(tapAt);
  assert.doesNotMatch(tapBlock, /env\(/);
  assert.match(tapBlock, /\.login-form :is\(input:not\(\[type="hidden"\]\), button\)/);
  const portfolio = readFileSync(portfolioPath, "utf8");
  const workAt = portfolio.lastIndexOf(".work-footer a {");
  assert.ok(workAt > 0, "portfolio globals.css has no work footer hit area");
  assert.doesNotMatch(portfolio.slice(workAt), /env\(/);
});

const portfolioCss = readFileSync(portfolioPath, "utf8")
  .replace(/^@import[^;]*;\n/gm, "")
  .replace(/^@source[^;]*;\n/gm, "");

function pageHtml() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/motion.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/theme.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/site-shell.css" />
    <link rel="stylesheet" href="/portfolio.css" />
    <style>
      html { font-size: 16px; scrollbar-width: none; }
      body { margin: 0; }
      *, *::before, *::after { animation: none !important; transition: none !important; }
    </style>
  </head>
  <body>
    <div class="site-shell" id="top">
      <header class="site-shell-bar">
        <div class="site-frame">
          <div class="site-shell-brand">
            <button class="site-shell-back" type="button" aria-label="Back">Back</button>
            <a class="site-shell-wordmark" href="/" aria-label="snicol.com, home"><span class="site-shell-mark"><span class="site-shell-wordmark-s">s</span><span class="site-shell-wordmark-n">n</span><span class="site-shell-wordmark-icol">icol</span><span class="site-shell-wordmark-com">.com</span></span></a>
          </div>
          <nav class="site-shell-nav" aria-label="Primary">
            <a class="site-shell-route" href="/"><span class="site-shell-route-lamp" aria-hidden="true"></span>Home</a>
            <a class="site-shell-route" href="/portfolio"><span class="site-shell-route-lamp" aria-hidden="true"></span>Portfolio</a>
            <a class="site-shell-route" href="/blog"><span class="site-shell-route-lamp" aria-hidden="true"></span>Blog</a>
            <a class="site-shell-route" href="/design"><span class="site-shell-route-lamp" aria-hidden="true"></span>Design</a>
          </nav>
          <div class="site-shell-tools">
            <button class="site-shell-icon-button site-shell-command-button" type="button" aria-label="Open command palette"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="3.6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>
            <button class="site-shell-icon-button site-shell-theme-toggle" type="button" aria-label="Switch to dark theme"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.4" fill="currentColor"/></svg></button>
            <button class="site-shell-icon-button site-shell-menu-button" type="button" aria-label="Open menu"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M3 8h10M3 11.5h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
          </div>
        </div>
      </header>
      <div class="site-shell-main" id="main-content">
        <div class="site-frame">
          <p>Latest writing. <a class="blog-back" href="/blog">All posts</a> from home.</p>
          <p>Motion study. <a class="text-link" href="/motion">Open the motion page</a> in Design.</p>
          <p>Registry study. <a class="text-link" href="/registry-proof">Open the registry proof</a> in Design.</p>
          <footer class="work-footer"><a href="/portfolio/automated-insights">Next: Automated Insights</a></footer>
        </div>
      </div>
    </div>
  </body>
</html>`;
}

const types = new Map([
  [".css", "text/css"],
  [".js", "text/javascript"],
]);

function serve() {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(pageHtml());
      return;
    }
    if (url.pathname === "/portfolio.css") {
      response.writeHead(200, { "content-type": "text/css; charset=utf-8" });
      response.end(portfolioCss);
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
      if (!address || typeof address === "string") throw new Error("tap target fixture has no port");
      resolve({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

function near(actual, expected, tolerance, label) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected} ± ${tolerance}, got ${actual}`);
}

async function maxChannelDelta(left, right) {
  const [a, b] = await Promise.all(
    [left, right].map((buffer) => sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })),
  );
  assert.equal(a.info.width, b.info.width, `pill width ${a.info.width} vs ${b.info.width}`);
  assert.equal(a.info.height, b.info.height, `pill height ${a.info.height} vs ${b.info.height}`);
  assert.equal(a.data.length, b.data.length);
  let max = 0;
  for (let index = 0; index < a.data.length; index += 1) {
    const delta = Math.abs(a.data[index] - b.data[index]);
    if (delta > max) max = delta;
  }
  return max;
}

test("top bar controls, text links, and the pending pill keep their boxes and grow the hit area", async () => {
  const { server, origin } = await serve();
  const pageErrors = [];
  const measured = [];
  try {
    const engines = [
      { name: "chromium", launch: () => chromium.launch() },
      { name: "webkit", launch: () => webkit.launch() },
    ];
    for (const engine of engines) {
      const browser = await engine.launch();
      try {
        const page = await browser.newPage({ deviceScaleFactor: 1 });
        page.on("pageerror", (error) => pageErrors.push(`${engine.name} ${error.message}`));
        await page.goto(origin, { waitUntil: "load" });
        await page.waitForFunction(() => document.fonts.status === "loaded");
        for (const theme of ["light", "dark"]) {
          await page.evaluate((value) => {
            document.documentElement.dataset.theme = value;
          }, theme);
          for (const width of [375, 1280]) {
            await page.setViewportSize({ width, height: 800 });
            const label = `${engine.name} ${theme} ${width}`;
            await page.waitForFunction(() => {
              const button = document.querySelector(".site-shell-theme-toggle");
              if (!(button instanceof HTMLElement)) return false;
              const box = button.getBoundingClientRect();
              const after = getComputedStyle(button, "::after");
              return Math.abs(box.width - 36) <= 0.5 && after.content !== "none" && after.position === "absolute";
            });
            const bar = await page.evaluate(() => {
              const hitOf = (element) => {
                const rect = element.getBoundingClientRect();
                const cx = rect.left + rect.width / 2;
                const cy = rect.top + rect.height / 2;
                const limit = Math.max(rect.width, rect.height) / 2 + 40;
                const owns = (x, y) => {
                  if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return false;
                  const node = document.elementFromPoint(x, y);
                  return node === element || (node instanceof Node && element.contains(node));
                };
                const walk = (dx, dy) => {
                  let last = 0;
                  for (let step = 1; step <= limit; step += 1) {
                    if (!owns(cx + dx * step, cy + dy * step)) break;
                    last = step;
                  }
                  return last;
                };
                const left = cx - walk(-1, 0);
                const right = cx + walk(1, 0);
                const top = cy - walk(0, -1);
                const bottom = cy + walk(0, 1);
                return {
                  left,
                  right: right + 1,
                  top,
                  bottom: bottom + 1,
                  width: right - left + 1,
                  height: bottom - top + 1,
                  boxWidth: rect.width,
                  boxHeight: rect.height,
                  boxLeft: rect.left,
                  boxRight: rect.right,
                };
              };
              const commandButton = document.querySelector(".site-shell-command-button");
              const themeButton = document.querySelector(".site-shell-theme-toggle");
              const menuButton = document.querySelector(".site-shell-menu-button");
              const wordmark = document.querySelector(".site-shell-wordmark");
              const nav = document.querySelector(".site-shell-nav");
              if (!(commandButton instanceof HTMLElement) || !(themeButton instanceof HTMLElement) || !(menuButton instanceof HTMLElement) || !(wordmark instanceof HTMLElement) || !(nav instanceof HTMLElement)) {
                return null;
              }
              const commandHit = hitOf(commandButton);
              const themeHit = hitOf(themeButton);
              const menuHit = hitOf(menuButton);
              const wordHit = hitOf(wordmark);
              const navDisplay = getComputedStyle(nav).display;
              const routes = [...document.querySelectorAll(".site-shell-route")].map((route) => {
                if (!(route instanceof HTMLElement)) return null;
                return { text: route.textContent ?? "", ...hitOf(route) };
              });
              const cy = themeButton.getBoundingClientRect().top + themeButton.getBoundingClientRect().height / 2;
              const ownerAt = (x) => {
                const node = document.elementFromPoint(x, cy);
                if (node === commandButton || (node instanceof Node && commandButton.contains(node))) return "command";
                if (node === themeButton || (node instanceof Node && themeButton.contains(node))) return "theme";
                if (node === menuButton || (node instanceof Node && menuButton.contains(node))) return "menu";
                return "other";
              };
              const commandThemeGap = themeHit.left - commandHit.right;
              const themeMenuGap = menuHit.left - themeHit.right;
              const between = [];
              if (commandThemeGap > 0.5) between.push(ownerAt((commandHit.right + themeHit.left) / 2));
              if (themeMenuGap > 0.5) between.push(ownerAt((themeHit.right + menuHit.left) / 2));
              return {
                commandHit,
                themeHit,
                menuHit,
                wordHit,
                routes,
                navDisplay,
                commandThemeGap,
                themeMenuGap,
                commandThemeBoxGap: themeHit.boxLeft - commandHit.boxRight,
                themeMenuBoxGap: menuHit.boxLeft - themeHit.boxRight,
                commandEdge: ownerAt(commandHit.right - 1),
                themeLeftEdge: ownerAt(themeHit.left),
                themeRightEdge: ownerAt(themeHit.right - 1),
                menuEdge: ownerAt(menuHit.left),
                between,
                scrollWidth: document.documentElement.scrollWidth,
                clientWidth: document.documentElement.clientWidth,
              };
            });
            assert.ok(bar, `${label} bar`);
            near(bar.commandHit.boxWidth, 36, 0.5, `${label} command box width`);
            near(bar.commandHit.boxHeight, 36, 0.5, `${label} command box height`);
            near(bar.themeHit.boxWidth, 36, 0.5, `${label} theme box width`);
            near(bar.themeHit.boxHeight, 36, 0.5, `${label} theme box height`);
            near(bar.menuHit.boxWidth, 36, 0.5, `${label} menu box width`);
            near(bar.menuHit.boxHeight, 36, 0.5, `${label} menu box height`);
            near(bar.wordHit.boxHeight, 27, 0.5, `${label} wordmark box height`);
            assert.ok(bar.commandHit.width >= 44 && bar.commandHit.width <= 45, `${label} command hit width ${bar.commandHit.width}`);
            assert.ok(bar.commandHit.height >= 44 && bar.commandHit.height <= 45, `${label} command hit height ${bar.commandHit.height}`);
            assert.ok(bar.themeHit.width >= 44 && bar.themeHit.width <= 45, `${label} theme hit width ${bar.themeHit.width}`);
            assert.ok(bar.themeHit.height >= 44 && bar.themeHit.height <= 45, `${label} theme hit height ${bar.themeHit.height}`);
            assert.ok(bar.menuHit.width >= 44 && bar.menuHit.width <= 45, `${label} menu hit width ${bar.menuHit.width}`);
            assert.ok(bar.menuHit.height >= 44 && bar.menuHit.height <= 45, `${label} menu hit height ${bar.menuHit.height}`);
            assert.ok(bar.wordHit.height >= 44 && bar.wordHit.height <= 45, `${label} wordmark hit height ${bar.wordHit.height}`);
            near(bar.commandThemeBoxGap, 8, 0.5, `${label} command-theme visible gap`);
            near(bar.themeMenuBoxGap, 8, 0.5, `${label} theme-menu visible gap`);
            assert.ok(bar.commandThemeGap >= -0.05 && bar.commandThemeGap <= 1, `${label} command-theme hit gap ${bar.commandThemeGap}`);
            assert.ok(bar.themeMenuGap >= -0.05 && bar.themeMenuGap <= 1, `${label} theme-menu hit gap ${bar.themeMenuGap}`);
            assert.equal(bar.commandEdge, "command", `${label} command edge was ${bar.commandEdge}`);
            assert.equal(bar.themeLeftEdge, "theme", `${label} theme left edge was ${bar.themeLeftEdge}`);
            assert.equal(bar.themeRightEdge, "theme", `${label} theme right edge was ${bar.themeRightEdge}`);
            assert.equal(bar.menuEdge, "menu", `${label} menu edge was ${bar.menuEdge}`);
            assert.ok(bar.between.every((owner) => owner !== "command" && owner !== "theme" && owner !== "menu"), `${label} gap resolved to ${bar.between.join(",")}`);
            assert.ok(bar.scrollWidth <= bar.clientWidth + 1, `${label} horizontal scroll`);
            if (width === 1280) {
              assert.notEqual(bar.navDisplay, "none", `${label} nav hidden`);
              assert.equal(bar.routes.length, 4, `${label} routes ${bar.routes.length}`);
              for (const route of bar.routes) {
                assert.ok(route, `${label} route`);
                near(route.boxHeight, 39, 0.5, `${label} ${route.text} box height`);
                assert.ok(route.height >= 44 && route.height <= 46, `${label} ${route.text} hit height ${route.height}`);
              }
            } else {
              assert.equal(bar.navDisplay, "none", `${label} nav display ${bar.navDisplay}`);
            }
            measured.push({
              engine: engine.name,
              theme,
              width,
              commandButton: { box: { width: bar.commandHit.boxWidth, height: bar.commandHit.boxHeight }, hit: { width: bar.commandHit.width, height: bar.commandHit.height } },
              themeToggle: { box: { width: bar.themeHit.boxWidth, height: bar.themeHit.boxHeight }, hit: { width: bar.themeHit.width, height: bar.themeHit.height } },
              menuButton: { box: { width: bar.menuHit.boxWidth, height: bar.menuHit.boxHeight }, hit: { width: bar.menuHit.width, height: bar.menuHit.height } },
              wordmark: { box: { height: bar.wordHit.boxHeight }, hit: { width: bar.wordHit.width, height: bar.wordHit.height } },
              nav: bar.routes.filter(Boolean).map((route) => ({ text: route.text, boxHeight: route.boxHeight, hitHeight: route.height })),
              commandThemeHitGap: bar.commandThemeGap,
              themeMenuHitGap: bar.themeMenuGap,
            });

            const focusTargets = [
              [".site-shell-wordmark", 27],
              [".site-shell-command-button", 36],
              [".site-shell-theme-toggle", 36],
              [".site-shell-menu-button", 36],
            ];
            if (width === 1280) focusTargets.push([".site-shell-route", 39]);
            for (const [selector, boxHeight] of focusTargets) {
              await page.locator(selector).first().evaluate((element) => {
                if (element instanceof HTMLElement) element.focus({ focusVisible: true });
              });
              await page.waitForFunction((sel) => {
                const element = document.querySelector(sel);
                return element instanceof HTMLElement && element.matches(":focus-visible");
              }, selector);
              const ring = await page.evaluate((sel) => {
                const element = document.querySelector(sel);
                if (!(element instanceof HTMLElement)) return null;
                const style = getComputedStyle(element);
                const rect = element.getBoundingClientRect();
                const probe = document.createElement("div");
                probe.style.color = "var(--ring)";
                document.body.append(probe);
                const ringColor = getComputedStyle(probe).color;
                probe.remove();
                const outlineWidth = Number.parseFloat(style.outlineWidth);
                const outlineOffset = Number.parseFloat(style.outlineOffset);
                return {
                  outlineWidth,
                  outlineOffset,
                  outlineStyle: style.outlineStyle,
                  outlineColor: style.outlineColor,
                  ringColor,
                  boxWidth: rect.width,
                  boxHeight: rect.height,
                  outlineBoxWidth: rect.width + (outlineOffset + outlineWidth) * 2,
                  outlineBoxHeight: rect.height + (outlineOffset + outlineWidth) * 2,
                };
              }, selector);
              assert.ok(ring, `${label} ${selector} focus`);
              assert.equal(ring.outlineWidth, 2, `${label} ${selector} outline ${ring.outlineWidth}`);
              assert.equal(ring.outlineOffset, 3, `${label} ${selector} offset ${ring.outlineOffset}`);
              assert.equal(ring.outlineStyle, "solid", `${label} ${selector} style ${ring.outlineStyle}`);
              assert.equal(ring.outlineColor, ring.ringColor, `${label} ${selector} color ${ring.outlineColor}`);
              near(ring.boxHeight, boxHeight, 0.5, `${label} ${selector} focus box`);
              near(ring.outlineBoxWidth, ring.boxWidth + 10, 0.5, `${label} ${selector} outline box width`);
              near(ring.outlineBoxHeight, ring.boxHeight + 10, 0.5, `${label} ${selector} outline box height`);
            }
            await page.evaluate(() => {
              const active = document.activeElement;
              if (active instanceof HTMLElement) active.blur();
            });

            await page.waitForFunction(() => {
              const link = document.querySelector(".blog-back");
              if (!(link instanceof HTMLElement)) return false;
              const after = getComputedStyle(link, "::after");
              return after.position === "absolute" && Math.abs(Number.parseFloat(after.height) - 44) <= 0.5;
            });
            const withRules = await page.evaluate(() => {
              const hitOf = (element) => {
                const rect = element.getBoundingClientRect();
                const cx = rect.left + rect.width / 2;
                const cy = rect.top + rect.height / 2;
                const limit = Math.max(rect.width, rect.height) / 2 + 40;
                const owns = (x, y) => {
                  if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return false;
                  const node = document.elementFromPoint(x, y);
                  return node === element || (node instanceof Node && element.contains(node));
                };
                const walk = (dx, dy) => {
                  let last = 0;
                  for (let step = 1; step <= limit; step += 1) {
                    if (!owns(cx + dx * step, cy + dy * step)) break;
                    last = step;
                  }
                  return last;
                };
                const left = cx - walk(-1, 0);
                const right = cx + walk(1, 0);
                const top = cy - walk(0, -1);
                const bottom = cy + walk(0, 1);
                return { width: right - left + 1, height: bottom - top + 1 };
              };
              const links = [...document.querySelectorAll(".blog-back, a.text-link, .work-footer a")];
              return {
                height: document.documentElement.scrollHeight,
                links: links.map((link) => {
                  if (!(link instanceof HTMLElement)) return null;
                  const rect = link.getBoundingClientRect();
                  return {
                    text: link.textContent ?? "",
                    top: rect.top,
                    left: rect.left,
                    width: rect.width,
                    height: rect.height,
                    hit: hitOf(link),
                  };
                }),
              };
            });
            const stripped = await page.addStyleTag({
              content: ".blog-back::after, .text-link::after, .work-footer a::after { content: none !important; } .blog-back, .text-link, .work-footer a { position: static !important; }",
            });
            await page.waitForFunction(() => getComputedStyle(document.querySelector(".blog-back"), "::after").content === "none");
            const withoutRules = await page.evaluate(() => {
              const links = [...document.querySelectorAll(".blog-back, a.text-link, .work-footer a")];
              return {
                height: document.documentElement.scrollHeight,
                links: links.map((link) => {
                  if (!(link instanceof HTMLElement)) return null;
                  const rect = link.getBoundingClientRect();
                  return { text: link.textContent ?? "", top: rect.top, left: rect.left, width: rect.width, height: rect.height };
                }),
              };
            });
            await stripped.evaluate((node) => node.remove());
            await page.waitForFunction(() => getComputedStyle(document.querySelector(".blog-back"), "::after").content !== "none");
            assert.equal(withRules.height, withoutRules.height, `${label} document height ${withRules.height} vs ${withoutRules.height}`);
            assert.equal(withRules.links.length, 4, `${label} text links ${withRules.links.length}`);
            for (let index = 0; index < withRules.links.length; index += 1) {
              const before = withRules.links[index];
              const after = withoutRules.links[index];
              assert.ok(before && after, `${label} link ${index}`);
              near(before.top, after.top, 0.05, `${label} ${before.text} top`);
              near(before.left, after.left, 0.05, `${label} ${before.text} left`);
              near(before.width, after.width, 0.05, `${label} ${before.text} width`);
              near(before.height, after.height, 0.05, `${label} ${before.text} height`);
              assert.ok(before.hit.width >= 44, `${label} ${before.text} hit width ${before.hit.width}`);
              assert.ok(before.hit.height >= 44 && before.hit.height <= 45, `${label} ${before.text} hit height ${before.hit.height}`);
              measured.push({
                engine: engine.name,
                theme,
                width,
                textLink: before.text,
                box: { width: before.width, height: before.height },
                hit: before.hit,
              });
            }

            const pillSelectors = [".site-shell-wordmark"];
            if (width === 1280) pillSelectors.push(".site-shell-route");
            for (const selector of pillSelectors) {
              await page.locator(selector).first().evaluate((element) => {
                element.setAttribute("data-pending", "true");
              });
              await page.waitForFunction((sel) => {
                const element = document.querySelector(sel);
                return element instanceof HTMLElement && getComputedStyle(element, "::before").opacity === "1";
              }, selector);
              const clip = await page.locator(selector).first().evaluate((element) => {
                const rect = element.getBoundingClientRect();
                return {
                  x: Math.max(0, Math.floor(rect.left - 12)),
                  y: Math.max(0, Math.floor(rect.top - 12)),
                  width: Math.ceil(rect.width) + 24,
                  height: Math.ceil(rect.height) + 24,
                };
              });
              const painted = await page.screenshot({ clip, type: "png" });
              const restore = await page.addStyleTag({
                content: ".site-shell-bar .site-shell-wordmark::before, .site-shell-bar .site-shell-route::before { inset: 0; padding-block: 0; border-radius: var(--snicol-radius-sm); background-clip: border-box; }",
              });
              await page.waitForFunction((sel) => {
                const element = document.querySelector(sel);
                if (!(element instanceof HTMLElement)) return false;
                const before = getComputedStyle(element, "::before");
                return before.opacity === "1" && before.backgroundClip === "border-box";
              }, selector);
              const original = await page.screenshot({ clip, type: "png" });
              const delta = await maxChannelDelta(painted, original);
              assert.ok(delta <= 1, `${label} ${selector} pending pill delta ${delta}/255`);
              await restore.evaluate((node) => node.remove());
              await page.locator(selector).first().evaluate((element) => {
                element.removeAttribute("data-pending");
              });
              await page.waitForFunction((sel) => {
                const element = document.querySelector(sel);
                return element instanceof HTMLElement && getComputedStyle(element, "::before").opacity === "0";
              }, selector);
            }
          }
        }
      } finally {
        await browser.close();
      }
    }
  } finally {
    await close(server);
  }
  if (process.env.SNICOL_TAP_MEASURE) writeFileSync("/tmp/tap-measure.json", JSON.stringify(measured));
  assert.deepEqual(pageErrors, []);
});
