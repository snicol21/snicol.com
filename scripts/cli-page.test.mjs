import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const require = createRequire(new URL("../packages/ui/package.json", import.meta.url));
const fontCss = require.resolve("@fontsource-variable/ibm-plex-sans/wght.css");
const fontDir = fontCss.slice(0, fontCss.lastIndexOf(sep));

const pageHtml = `<!doctype html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="/font/wght.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
    <link rel="stylesheet" href="/apps/home/src/app/cli/cli.module.css" />
    <style>
      body { margin: 0; }
      .toc, .toc a, .tocLabel, .code { font-family: "IBM Plex Sans Variable", sans-serif; }
      #probe2 { margin-top: var(--snicol-space-2); }
      #probe6 { margin-top: var(--snicol-space-6); }
      .narrow { width: 220px; }
    </style>
  </head>
  <body>
    <div id="probe2"></div>
    <div id="probe6"></div>
    <nav class="toc" aria-label="On this page">
      <div class="tocGroup">
        <p class="tocLabel">Quickstart</p>
        <ol class="tocFull">
          <li><a href="#a">1. Install</a></li>
          <li><a href="#b">2. Get an API key</a></li>
        </ol>
        <ol class="tocShort">
          <li><a href="#a" aria-label="1. Install">Install</a></li>
        </ol>
      </div>
      <div class="tocBranch">
        <p class="tocLabel">Tasks</p>
        <div class="tocGroup">
          <p class="tocLabel">Blog posts</p>
          <ol class="tocFull">
            <li><a href="#c">snicol blog create</a></li>
            <li><a href="#d">snicol blog update</a></li>
          </ol>
        </div>
      </div>
      <div class="tocGroup">
        <p class="tocLabel">More</p>
        <ol class="tocFull">
          ${Array.from({ length: 26 }, (_, index) => `<li><a href="#n${index}">Flag ${index}</a></li>`).join("")}
        </ol>
      </div>
      <div class="tocGroup">
        <p class="tocLabel">For agents</p>
        <ol class="tocFull"><li><a href="#e">For agents</a></li></ol>
      </div>
    </nav>
    <div style="height: 4000px"></div>
    <script>
      const nav = document.querySelector(".toc");
      const apply = () => {
        const next = Math.ceil(nav.getBoundingClientRect().height) + "px";
        if (nav.style.getPropertyValue("--toc-block") !== next) nav.style.setProperty("--toc-block", next);
      };
      apply();
      new ResizeObserver(apply).observe(nav);
    </script>
    <div class="code narrow">
      <pre><code><span class="flagWord">snicol</span> <span class="flagWord">blog</span> <span class="flagWord">get</span> <span class="flagWord">(--id</span> <span class="flagWord">&lt;id&gt;</span> <span class="flagWord">|</span> <span class="flagWord">--slug</span> <span class="flagWord">&lt;slug&gt;)</span> <span class="flagWord">[--json]</span></code></pre>
    </div>
  </body>
</html>`;

const types = new Map([
  [".css", "text/css"],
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
      const relative = normalize(decodeURIComponent(url.pathname.slice("/font/".length)));
      if (relative.startsWith("..") || relative.includes(`..${sep}`)) {
        response.writeHead(403);
        response.end();
        return;
      }
      try {
        const body = await readFile(join(fontDir, relative));
        response.writeHead(200, { "content-type": types.get(extname(relative)) ?? "application/octet-stream" });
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
    const path = join(root, relative);
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) {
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
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function readToc(page) {
  return page.evaluate(() => {
    const nav = document.querySelector(".toc");
    const visible = (node) => node instanceof HTMLElement && node.getClientRects().length > 0;
    const agents = [...nav.querySelectorAll("a")].find((link) => link.textContent.trim() === "For agents" && visible(link));
    const first = [...nav.querySelectorAll("a")].find((link) => visible(link));
    return {
      agentsBottom: agents.getBoundingClientRect().bottom,
      client: nav.clientHeight,
      firstTop: first.getBoundingClientRect().top,
      overflow: getComputedStyle(nav).overflowY,
      scroll: nav.scrollHeight,
    };
  });
}

function near(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) <= 0.6, `${label}: ${actual} vs token ${expected}`);
}

test("CLI ink gaps match the space tokens, and flags stay whole", async () => {
  const server = await serve();
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const origin = `http://127.0.0.1:${address.port}/`;
  const browser = await chromium.launch();
  const foregrounds = [];
  try {
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ colorScheme: theme, viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      await page.goto(origin);
      await page.evaluate((name) => {
        if (name === "dark") document.documentElement.dataset.theme = "dark";
        else delete document.documentElement.dataset.theme;
      }, theme);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => {
        const nav = document.querySelector(".toc");
        const block = nav?.style.getPropertyValue("--toc-block") ?? "";
        return block.endsWith("px") && Number.parseFloat(block) > 0;
      });
      const measured = await page.evaluate(() => {
        const ink = (node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
          return { bottom: Math.max(...rects.map((rect) => rect.bottom)), top: Math.min(...rects.map((rect) => rect.top)) };
        };
        const rows = [...document.querySelectorAll(".tocFull a, p.tocLabel")].filter((node) => node.getClientRects().length > 0);
        const gaps = [];
        for (let index = 1; index < rows.length; index += 1) {
          const previous = ink(rows[index - 1]);
          const current = ink(rows[index]);
          gaps.push({ from: rows[index - 1].textContent.trim(), to: rows[index].textContent.trim(), gap: current.top - previous.bottom });
        }
        const slug = [...document.querySelectorAll(".flagWord")].find((node) => node.textContent === "--slug");
        const toc = document.querySelector(".toc");
        const foreground = getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim();
        return {
          flagRects: slug ? [...slug.getClientRects()].filter((rect) => rect.width > 0).length : 0,
          foreground,
          gaps,
          space2: Number.parseFloat(getComputedStyle(document.getElementById("probe2")).marginTop),
          space6: Number.parseFloat(getComputedStyle(document.getElementById("probe6")).marginTop),
          tocClient: toc.clientHeight,
          tocOverflow: getComputedStyle(toc).overflowY,
          tocScroll: toc.scrollHeight,
          wrap: getComputedStyle(document.querySelector(".code pre")).overflowWrap,
        };
      });
      assert.equal(measured.wrap, "normal", theme);
      assert.equal(measured.flagRects, 1, `${theme} split --slug`);
      assert.equal(measured.tocOverflow, "visible", `${theme} TOC overflow ${measured.tocOverflow}`);
      assert.ok(measured.tocScroll > 900, `${theme} TOC height ${measured.tocScroll}`);
      assert.ok(Math.abs(measured.tocScroll - measured.tocClient) <= 1, `${theme} TOC scrolls inside itself ${measured.tocScroll} vs ${measured.tocClient}`);
      await page.evaluate(() => window.scrollTo(0, 600));
      await page.waitForFunction(() => Math.abs(window.scrollY - 600) < 1);
      const stuck = await readToc(page);
      assert.equal(stuck.overflow, "visible", `${theme} 900 stuck overflow`);
      assert.ok(Math.abs(stuck.scroll - stuck.client) <= 1, `${theme} 900 inner scroll ${stuck.scroll} vs ${stuck.client}`);
      assert.ok(stuck.agentsBottom <= 900 + 0.5, `${theme} 900 For agents bottom ${stuck.agentsBottom}`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(() => window.scrollY < 1);
      const restored = await readToc(page);
      assert.ok(restored.firstTop >= 0 && restored.firstTop < 900, `${theme} 900 first link ${restored.firstTop}`);
      assert.ok(measured.foreground.length > 0, theme);
      foregrounds.push(measured.foreground);
      const linkGap = measured.gaps.find((row) => row.from === "1. Install");
      const labelGap = measured.gaps.find((row) => row.from === "Quickstart");
      const sectionGap = measured.gaps.find((row) => row.to === "Tasks");
      near(linkGap.gap, measured.space2, `${theme} link gap`);
      near(labelGap.gap, measured.space2, `${theme} label gap`);
      near(sectionGap.gap, measured.space6, `${theme} section gap`);
      console.log(`${theme} 1280 ink gaps link ${linkGap.gap.toFixed(2)} label ${labelGap.gap.toFixed(2)} section ${sectionGap.gap.toFixed(2)} tokens ${measured.space2}/${measured.space6}`);
      await context.close();
    }
    assert.notEqual(foregrounds[0], foregrounds[1]);
    for (const height of [900, 800]) {
      for (const theme of ["light", "dark"]) {
        const context = await browser.newContext({ colorScheme: theme, viewport: { width: 1280, height } });
        const page = await context.newPage();
        await page.goto(origin);
        await page.evaluate((name) => {
          if (name === "dark") document.documentElement.dataset.theme = "dark";
          else delete document.documentElement.dataset.theme;
        }, theme);
        await page.waitForFunction(() => {
          const block = document.querySelector(".toc")?.style.getPropertyValue("--toc-block") ?? "";
          return block.endsWith("px") && Number.parseFloat(block) > 0;
        });
        await page.evaluate(() => window.scrollTo(0, 600));
        await page.waitForFunction(() => Math.abs(window.scrollY - 600) < 1);
        const stuck = await readToc(page);
        assert.equal(stuck.overflow, "visible", `${theme} ${height} overflow`);
        assert.ok(Math.abs(stuck.scroll - stuck.client) <= 1, `${theme} ${height} inner scroll`);
        assert.ok(stuck.agentsBottom <= height + 0.5, `${theme} ${height} For agents bottom ${stuck.agentsBottom}`);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForFunction(() => window.scrollY < 1);
        const restored = await readToc(page);
        assert.ok(restored.firstTop >= 0 && restored.firstTop < height, `${theme} ${height} first link ${restored.firstTop}`);
        console.log(`${theme} ${height} For agents bottom ${stuck.agentsBottom.toFixed(1)}`);
        await context.close();
      }
    }
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ colorScheme: theme, viewport: { width: 375, height: 800 } });
      const page = await context.newPage();
      await page.goto(origin);
      await page.evaluate((name) => {
        if (name === "dark") document.documentElement.dataset.theme = "dark";
        else delete document.documentElement.dataset.theme;
      }, theme);
      const phone = await page.evaluate(() => {
        const full = document.querySelector(".tocFull");
        const short = document.querySelector(".tocShort a");
        return {
          clientWidth: document.documentElement.clientWidth,
          fullDisplay: getComputedStyle(full).display,
          scrollWidth: document.documentElement.scrollWidth,
          shortMin: Number.parseFloat(getComputedStyle(short).minHeight),
        };
      });
      assert.equal(phone.fullDisplay, "none", `${theme} phone shows the full TOC`);
      assert.ok(phone.shortMin >= 44, `${theme} phone target ${phone.shortMin}`);
      assert.ok(phone.scrollWidth <= phone.clientWidth + 1, `${theme} phone overflow ${phone.scrollWidth}`);
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
});
