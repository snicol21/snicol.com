import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const root = new URL("..", import.meta.url);
const rootPath = root.pathname;
const shellSource = readFileSync(new URL("packages/ui/src/components/site-shell.tsx", root), "utf8");
const shellCss = readFileSync(new URL("packages/ui/src/styles/site-shell.css", root), "utf8");
const homePage = readFileSync(new URL("apps/home/src/app/page.tsx", root), "utf8");
const homeLayout = readFileSync(new URL("apps/home/src/app/layout.tsx", root), "utf8");

const require = createRequire(new URL("../packages/ui/package.json", import.meta.url));
const fontDir = dirname(require.resolve("@fontsource-variable/ibm-plex-sans/wght.css"));
const bigOFirst =
  "For those who are new to programming, learning Big O notation can be challenging, but it's a crucial skill that is often tested in interviews at big companies.";

test("Home canonical stays on the page, and child routes do not inherit one", () => {
  assert.match(homePage, /export const metadata[^=]*=\s*\{\s*alternates:\s*\{\s*canonical:\s*"\/"/);
  assert.equal(homeLayout.includes("canonical"), false);
  for (const route of ["about", "now", "cli", "resume", "login", "admin"]) {
    const source = readFileSync(new URL(`apps/home/src/app/${route}/page.tsx`, root), "utf8");
    assert.equal(source.includes("canonical"), false, route);
  }
  assert.equal(shellSource.includes('href="#main-content"'), true);
  assert.equal(shellSource.includes('id="main-content"'), true);
  assert.match(shellCss, /\.site-shell-skip\s*\{[^}]*transform:\s*translateY\(-200%\)/);
  assert.match(shellCss, /\.site-shell-skip:focus-visible\s*\{[^}]*transform:\s*translateY\(0\)/);
});

const pageHtml = `<!doctype html>
<html lang="en" data-theme="light">
  <head>
    <link rel="stylesheet" href="/font/wght.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/site-shell.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/post-row.css" />
    <style>
      :focus-visible { outline: 2px solid var(--ring); outline-offset: 3px; }
      body { margin: 0; background: var(--background); color: var(--foreground); font-family: var(--snicol-font-text); }
      .post-list { max-width: var(--snicol-measure); }
    </style>
  </head>
  <body>
    <div class="site-shell">
      <a class="site-shell-skip" href="#main-content">Skip to content</a>
      <header class="site-shell-bar">
        <div class="site-frame">
          <div class="site-shell-brand">
            <button type="button" class="site-shell-back">Back</button>
            <a class="site-shell-wordmark" href="/">snicol.com</a>
          </div>
        </div>
      </header>
      <div class="site-shell-main" id="main-content" tabindex="-1">
        <div class="site-frame">
          <button type="button" id="first-control">First control</button>
          <ul class="post-list">
            <li>
              <a class="post-row" href="/blog/example">
                <p class="post-row-meta">Mar 29, 2023</p>
                <div class="post-row-body">
                  <h2 class="post-title">Placeholder title</h2>
                  <p class="post-row-excerpt">${bigOFirst}</p>
                </div>
              </a>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </body>
</html>`;

const types = new Map([
  [".css", "text/css"],
  [".html", "text/html"],
  [".woff2", "font/woff2"],
]);

function serve() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(pageHtml);
      return;
    }
    if (url.pathname.startsWith("/font/")) {
      const fontRelative = normalize(decodeURIComponent(url.pathname.slice("/font/".length)));
      if (fontRelative.startsWith("..") || fontRelative.includes(`..${sep}`)) {
        response.writeHead(403);
        response.end();
        return;
      }
      const fontPath = join(fontDir, fontRelative);
      const fontPrefix = fontDir.endsWith(sep) ? fontDir : fontDir + sep;
      if (fontPath !== fontDir && !fontPath.startsWith(fontPrefix)) {
        response.writeHead(403);
        response.end();
        return;
      }
      try {
        const body = await readFile(fontPath);
        response.writeHead(200, { "content-type": types.get(extname(fontPath)) ?? "application/octet-stream" });
        response.end(body);
      } catch {
        response.writeHead(404);
        response.end();
      }
      return;
    }
    const relative = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, "");
    if (relative.startsWith("..") || relative.includes(`..${sep}`)) {
      response.writeHead(403);
      response.end();
      return;
    }
    const path = join(rootPath, relative);
    const rootPrefix = rootPath.endsWith(sep) ? rootPath : rootPath + sep;
    if (path !== rootPath && !path.startsWith(rootPrefix)) {
      response.writeHead(403);
      response.end();
      return;
    }
    try {
      const body = await readFile(path);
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
      if (!address || typeof address === "string") throw new Error("skip link fixture has no port");
      resolve({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

function channel(value) {
  const unit = value / 255;
  return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

function contrastRatio(foreground, background) {
  const luminance = (rgb) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function parseRgb(value) {
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  assert.ok(match, value);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

for (const [name, browserType] of [
  ["chromium", chromium],
  ["webkit", webkit],
]) {
  test(`Skip to content is the first tab stop and focuses #main-content in ${name}`, async () => {
    const { server, origin } = await serve();
    const browser = await browserType.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.goto(origin);
      const hidden = await page.locator(".site-shell-skip").boundingBox();
      assert.ok(hidden, "skip link has no box");
      assert.ok(hidden.y + hidden.height <= 0, `${name} skip link should sit off screen before focus`);

      await page.keyboard.press("Tab");
      const first = await page.evaluate(() => document.activeElement?.textContent);
      assert.equal(first, "Skip to content");
      await page.keyboard.press("Enter");
      const target = await page.evaluate(() => ({
        id: document.activeElement?.id,
        outline: getComputedStyle(document.activeElement).outlineStyle,
      }));
      assert.equal(target.id, "main-content");
      assert.equal(target.outline, "none", `${name} main target outline`);
      await page.keyboard.press("Tab");
      const next = await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.className);
      assert.equal(next, "first-control", `${name} next tab landed on ${next}`);
      const backHidden = await page.getByRole("button", { name: "Back" }).getAttribute("aria-hidden");
      assert.equal(backHidden, null);

      for (const width of [1280, 375]) {
        for (const theme of ["light", "dark"]) {
          await page.setViewportSize({ width, height: width === 375 ? 812 : 800 });
          await page.goto(origin);
          await page.evaluate((value) => {
            document.documentElement.setAttribute("data-theme", value);
          }, theme);
          await page.keyboard.press("Tab");
          const box = await page.locator(".site-shell-skip").boundingBox();
          const bar = await page.locator(".site-shell-bar").boundingBox();
          assert.ok(box, `${name} ${theme} ${width}`);
          assert.ok(bar, `${name} ${theme} ${width} bar`);
          assert.ok(box.y >= bar.y + bar.height - 1, `${name} ${theme} ${width} y ${box.y} covers the bar`);
          assert.ok(box.x >= 0 && box.y >= 2, `${name} ${theme} ${width} y ${box.y}`);
          assert.ok(box.x + box.width <= width, `${name} ${theme} ${width} right ${box.x + box.width}`);
          assert.ok(box.y + box.height <= (width === 375 ? 812 : 800));
          const overlap = await page.evaluate(() => {
            const skip = document.querySelector(".site-shell-skip");
            const skipBox = skip.getBoundingClientRect();
            return [...document.querySelectorAll("a, button")]
              .filter((node) => node !== skip)
              .filter((node) => {
                const rect = node.getBoundingClientRect();
                if (rect.width < 1 || rect.height < 1) return false;
                const left = Math.max(skipBox.left, rect.left);
                const top = Math.max(skipBox.top, rect.top);
                const right = Math.min(skipBox.right, rect.right);
                const bottom = Math.min(skipBox.bottom, rect.bottom);
                return right - left > 0.5 && bottom - top > 0.5;
              })
              .map((node) => (node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 40));
          });
          assert.deepEqual(overlap, [], `${name} ${theme} ${width} overlaps ${overlap.join(", ")}`);
          const colors = await page.evaluate(() => {
            const link = document.querySelector(".site-shell-skip");
            const style = getComputedStyle(link);
            return {
              color: style.color,
              background: style.backgroundColor,
              outline: style.outlineStyle,
              focused: document.activeElement === link,
            };
          });
          assert.equal(colors.focused, true, `${name} ${theme} ${width}`);
          assert.equal(colors.outline, "solid", `${name} ${theme} ${width} ring`);
          const ratio = contrastRatio(parseRgb(colors.color), parseRgb(colors.background));
          assert.ok(ratio >= 4.5, `${name} ${theme} ${width} contrast ${ratio}`);
          await page.keyboard.press("Enter");
        }
      }

      await page.evaluate(() => document.fonts.ready);
      const plexLoaded = await page.evaluate(() => document.fonts.check('1rem "IBM Plex Sans Variable"'));
      assert.equal(plexLoaded, true, `${name} IBM Plex Sans Variable did not load`);
      for (const width of [1280, 768, 375, 320]) {
        await page.setViewportSize({ width, height: 900 });
        const fit = await page.locator(".post-row-excerpt").evaluate((node) => ({
          text: node.textContent,
          width: Math.round(node.getBoundingClientRect().width),
          clientHeight: node.clientHeight,
          scrollHeight: node.scrollHeight,
        }));
        assert.equal(fit.text, bigOFirst);
        assert.equal(fit.text?.endsWith("."), true);
        assert.equal(
          fit.scrollHeight,
          fit.clientHeight,
          `${name} ${width} clamps ${fit.scrollHeight} > ${fit.clientHeight} at ${fit.width}px`,
        );
      }
    } finally {
      await browser.close();
      await close(server);
    }
  });
}
