import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { devices, webkit } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const require = createRequire(new URL("../packages/ui/package.json", import.meta.url));
const { ModuleKind, ScriptTarget, transpileModule } = require("typescript");
const toTopJs = transpileModule(readFileSync(new URL("../packages/ui/src/to-top.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
}).outputText.replaceAll("export ", "");

const cardHover = /\.(?:post-row|directory-card|work-card|catalog-row|post-hero-cue)[^{;]*:hover/g;

function nearestMedia(source, index) {
  const start = source.lastIndexOf("@media", index);
  if (start < 0) return "";
  return source.slice(start, source.indexOf("{", start));
}

test("card and list-link hover rules sit behind a fine pointer", () => {
  const files = [
    "packages/ui/src/styles/motion.css",
    "packages/ui/src/styles/post-row.css",
    "packages/ui/src/styles/site-shell.css",
    "apps/home/src/app/globals.css",
    "apps/content/src/app/(site)/globals.css",
    "apps/portfolio/src/app/globals.css",
    "apps/design/src/app/globals.css",
  ];
  for (const file of files) {
    const source = readFileSync(join(root, file), "utf8");
    cardHover.lastIndex = 0;
    for (const match of source.matchAll(cardHover)) {
      const media = nearestMedia(source, match.index ?? 0);
      assert.match(media, /hover:\s*hover/, `${file} ${match[0]}`);
      assert.match(media, /pointer:\s*fine/, `${file} ${match[0]}`);
    }
  }
});

const phone = {
  ...devices["iPhone 13"],
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
};

function cardPage() {
  return `<!doctype html><html lang="en"><head>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
<link rel="stylesheet" href="/packages/ui/src/styles/theme.css" />
<link rel="stylesheet" href="/packages/ui/src/styles/site-shell.css" />
<style>
  body { margin: 0; background: #fbfaf7; color: #11141a; font: 16px/1.5 system-ui, sans-serif; }
  main { display: grid; gap: 16px; padding: 88px 16px 32px; }
  .directory-card, .work-card, .catalog-row {
    display: flex;
    align-items: center;
    min-height: 72px;
    padding: 16px 20px;
    border: 1px solid #e4e0d8;
    border-radius: 16px;
    background: #fff;
    color: inherit;
    text-decoration: none;
  }
</style></head><body>
<main>
  <a class="post-row" href="/blog/big-o-notation">
    <p class="post-row-meta"><time datetime="2026-01-01">Jan 1, 2026</time></p>
    <div class="post-row-body">
      <h2 class="post-title">Big O notation</h2>
      <p class="post-row-excerpt">How cost grows.</p>
      <p class="post-row-cue"><span>Read post</span></p>
    </div>
  </a>
  <a class="post-row" href="/blog/how-rhythm-holds">
    <p class="post-row-meta"><time datetime="2025-11-02">Nov 2, 2025</time></p>
    <div class="post-row-body">
      <h2 class="post-title">How rhythm holds</h2>
      <p class="post-row-excerpt">A steady beat in the interface.</p>
      <p class="post-row-cue"><span>Read post</span></p>
    </div>
  </a>
  <a class="directory-card snicol-lift snicol-press snicol-card-lift" href="/design"><span class="directory-card-frame">Design</span></a>
  <a class="work-card snicol-lift snicol-press snicol-card-lift" href="/portfolio/snicol-com"><span>This site</span></a>
  <a class="catalog-row snicol-row" href="/design/button"><span class="catalog-row-title">Button</span></a>
</main>
</body></html>`;
}

function shellPage(path) {
  return `<!doctype html><html lang="en"><head>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
<link rel="stylesheet" href="/packages/ui/src/styles/site-shell.css" />
<link rel="stylesheet" href="/packages/ui/src/styles/to-top.css" />
<style>
  html, body { margin: 0; background: #fbfaf7; color: #11141a; font: 16px/1.5 system-ui, sans-serif; }
  .site-shell-bar { background: #fbfaf7; }
  article p { margin: 0 0 12px; }
</style></head><body>
<div class="site-shell" id="top" tabindex="-1">
  <header class="site-shell-bar"><div class="site-frame"><a class="site-shell-wordmark" href="/">snicol.com</a></div></header>
  <div class="site-shell-main"><div class="site-frame"><article><h1>${path}</h1><div style="height:400vh"></div></article></div></div>
  <footer class="site-footer"><div class="site-frame"><p class="site-footer-copy">© 2026 Spencer Nicol</p></div></footer>
  <div class="to-top-rail"><div class="site-frame">
    <a aria-label="Back" class="to-back" data-no-pending href="/blog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M10.5 17.5 5 12l5.5-5.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></a>
    <a aria-label="Back to top" class="to-top" href="#top"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/></svg></a>
  </div></div>
</div></body></html>`;
}

function keyPage() {
  return `<!doctype html><html lang="en"><head>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>body { margin: 0; height: 300vh; }</style></head><body>
<div id="top"></div>
<a class="to-back" href="/blog">Back</a>
<a class="to-top" href="#top">Back to top</a>
<script>${toTopJs}
const back = document.querySelector(".to-back");
back.addEventListener("keydown", (event) => {
  back.dataset.prevented = String(false);
  if (cornerBackKeyAction(event, "down") === "prevent") event.preventDefault();
  back.dataset.prevented = String(event.defaultPrevented);
});
back.addEventListener("keyup", (event) => {
  const action = cornerBackKeyAction(event, "up");
  if (action === "ignore") return;
  event.preventDefault();
  if (action === "activate") location.assign(back.href);
});
back.addEventListener("click", (event) => {
  if (cornerBackClickAction(event) === "scroll") {
    event.preventDefault();
    return;
  }
  event.preventDefault();
  location.assign(back.href);
});
</script></body></html>`;
}

const types = new Map([[".css", "text/css"], [".woff2", "font/woff2"]]);

function serve() {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/blog") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(cardPage());
      return;
    }
    if (url.pathname === "/keys") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(keyPage());
      return;
    }
    if (["/about", "/design", "/portfolio", "/blog/big-o-notation", "/resume", "/design/button", "/portfolio/snicol-com"].includes(url.pathname)) {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(shellPage(url.pathname));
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

function overlaps(a, b) {
  return a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
}

test("one tap on each card navigates in touch WebKit", async () => {
  const { server, origin } = await serve();
  const browser = await webkit.launch();
  const context = await browser.newContext(phone);
  const page = await context.newPage();
  try {
    const media = await (async () => {
      await page.goto(`${origin}/blog`);
      return page.evaluate(() => ({
        hover: matchMedia("(hover: hover)").matches,
        fine: matchMedia("(pointer: fine)").matches,
        coarse: matchMedia("(pointer: coarse)").matches,
        touch: matchMedia("(hover: none) and (pointer: coarse)").matches,
      }));
    })();
    assert.equal(media.hover, false);
    assert.equal(media.fine, false);
    assert.equal(media.coarse, true);
    const cards = [
      [".post-row", "/blog/big-o-notation"],
      [".directory-card", "/design"],
      [".work-card", "/portfolio/snicol-com"],
      [".catalog-row", "/design/button"],
    ];
    for (const [selector, path] of cards) {
      await page.goto(`${origin}/blog`);
      const card = page.locator(selector).first();
      const nested = await card.evaluate((node) => node.querySelectorAll("a, button").length);
      assert.equal(nested, 0, selector);
      await card.tap();
      await page.waitForURL((url) => url.pathname === path);
      assert.equal(new URL(page.url()).pathname, path, selector);
    }
    const shots = process.env.SNICOL_IPHONE_SHOTS;
    if (shots) {
      await page.goto(`${origin}/blog`);
      mkdirSync(shots, { recursive: true });
      await page.screenshot({ path: join(shots, "blog-cards-390.png") });
    }
  } finally {
    await browser.close();
    server.close();
  }
});

test("standalone footer copyright clears both corner buttons", async () => {
  const { server, origin } = await serve();
  const browser = await webkit.launch();
  const context = await browser.newContext(phone);
  const page = await context.newPage();
  try {
    const paths = ["/about", "/design", "/portfolio", "/blog/big-o-notation", "/resume"];
    for (const path of paths) {
      await page.goto(`${origin}${path}`);
      await page.evaluate(() => {
        document.documentElement.dataset.standalone = "true";
        document.querySelector(".site-shell")?.style.setProperty("--to-corner-safe-bottom", "34px");
      });
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForFunction(() => {
        const copy = document.querySelector(".site-footer-copy");
        const back = document.querySelector(".to-back");
        const top = document.querySelector(".to-top");
        if (!(copy instanceof HTMLElement) || !(back instanceof HTMLElement) || !(top instanceof HTMLElement)) return false;
        const topStyle = getComputedStyle(top);
        const backStyle = getComputedStyle(back);
        const copyRect = copy.getBoundingClientRect();
        return (
          backStyle.display !== "none" &&
          topStyle.visibility === "visible" &&
          Number.parseFloat(topStyle.opacity) >= 0.99 &&
          copyRect.height > 0 &&
          copyRect.bottom <= window.innerHeight + 1
        );
      });
      const boxes = await page.evaluate(() => {
        const rect = (node) => {
          const box = node.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
        };
        const copy = document.querySelector(".site-footer-copy");
        const back = document.querySelector(".to-back");
        const top = document.querySelector(".to-top");
        return { copy: rect(copy), back: rect(back), top: rect(top) };
      });
      const backGap = boxes.back.top - boxes.copy.bottom;
      const topGap = boxes.top.top - boxes.copy.bottom;
      assert.equal(overlaps(boxes.copy, boxes.back), false, `${path} copyright overlaps Back`);
      assert.equal(overlaps(boxes.copy, boxes.top), false, `${path} copyright overlaps Back to top`);
      // 0.05px covers getBoundingClientRect rounding. The designed air is 12px.
      assert.ok(backGap >= 12 - 0.05, `${path} Back gap ${backGap.toFixed(2)}px is under 12`);
      assert.ok(topGap >= 12 - 0.05, `${path} Back to top gap ${topGap.toFixed(2)}px is under 12`);
      console.log(`${path} copyright gap back=${backGap.toFixed(2)} top=${topGap.toFixed(2)}`);
      const shots = process.env.SNICOL_IPHONE_SHOTS;
      if (shots && path === "/blog/big-o-notation") {
        mkdirSync(shots, { recursive: true });
        await page.screenshot({ path: join(shots, "blog-post-footer-standalone-390.png") });
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
});

test("Shift+Space on corner Back does not navigate", async () => {
  const { server, origin } = await serve();
  const browser = await webkit.launch();
  const context = await browser.newContext(phone);
  const page = await context.newPage();
  try {
    await page.goto(`${origin}/keys`);
    await page.evaluate(() => window.scrollTo(0, 700));
    await page.focus(".to-back");
    await page.keyboard.press("Shift+Space");
    await page.waitForFunction(() => document.querySelector(".to-back")?.dataset.prevented === "false");
    assert.equal(new URL(page.url()).pathname, "/keys");
    const topBefore = await page.evaluate(() => {
      const link = document.querySelector(".to-top");
      link.focus();
      return location.pathname;
    });
    await page.keyboard.press("Shift+Space");
    assert.equal(new URL(page.url()).pathname, topBefore);
    await page.focus(".to-back");
    await page.keyboard.press("Space");
    await page.waitForURL((url) => url.pathname === "/blog");
    assert.equal(new URL(page.url()).pathname, "/blog");
  } finally {
    await browser.close();
    server.close();
  }
});
