import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const types = new Map([
  [".css", "text/css"],
  [".html", "text/html"],
]);

const home = `<!doctype html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/site-shell.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/motion.css" />
  </head>
  <body>
    <div class="site-shell">
      <header class="site-shell-bar">
        <a class="site-shell-wordmark snicol-bar" href="/" aria-label="snicol.com, home">
          <span class="site-shell-mark">
            <span class="site-shell-wordmark-s">s</span><span class="site-shell-wordmark-n">n</span><span class="site-shell-wordmark-icol">icol</span><span class="site-shell-wordmark-com">.com</span>
          </span>
          <span aria-hidden="true" class="site-shell-wordmark-play">
            <span class="site-shell-wordmark-s" data-ch="s" data-motion="slide" data-slot="s"></span>
            <span data-ch="p" data-i="0" data-motion="leave"></span>
            <span data-ch="e" data-i="1" data-motion="leave"></span>
            <span data-ch="n" data-i="2" data-motion="leave"></span>
            <span data-ch="c" data-i="3" data-motion="leave"></span>
            <span data-ch="e" data-i="4" data-motion="leave"></span>
            <span data-ch="r" data-i="5" data-motion="leave"></span>
            <span data-ch="&#160;" data-i="5" data-motion="leave"></span>
            <span data-motion="slide" data-slot="nicol"><span class="site-shell-wordmark-n" data-ch="n"></span><span class="site-shell-wordmark-icol" data-ch="icol"></span></span>
          </span>
        </a>
        <nav class="site-shell-menu" aria-label="Site menu">
          <p class="site-shell-menu-mark" aria-hidden="true">
            <span class="site-shell-mark">
              <span class="site-shell-wordmark-s">s</span><span class="site-shell-wordmark-n">n</span><span class="site-shell-wordmark-icol">icol</span><span class="site-shell-wordmark-com">.com</span>
            </span>
          </p>
        </nav>
      </header>
    </div>
  </body>
</html>`;

function serve() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(home);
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
      if (!address || typeof address === "string") throw new Error("home fixture has no port");
      resolve({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function readMarks(page) {
  return page.evaluate(() => {
    const letters = (root) => {
      if (!(root instanceof Element)) return [];
      return [...root.querySelectorAll(".site-shell-wordmark-s, .site-shell-wordmark-n, .site-shell-wordmark-icol, .site-shell-wordmark-com")].map((node) => {
        const style = getComputedStyle(node);
        return { opacity: style.opacity, visibility: style.visibility, text: node.textContent };
      });
    };
    const play = document.querySelector(".site-shell-wordmark-play");
    const firstLeave = play?.querySelector('[data-motion="leave"][data-i="0"]');
    return {
      menu: letters(document.querySelector(".site-shell-menu-mark .site-shell-mark")),
      hero: letters(document.querySelector(".site-shell-wordmark > .site-shell-mark")),
      playDisplay: play ? getComputedStyle(play).display : "missing",
      firstLeaveOpacity: firstLeave ? getComputedStyle(firstLeave).opacity : "missing",
    };
  });
}

function assertMenuVisible(sample, at) {
  assert.deepEqual(
    sample.menu.map((letter) => letter.text),
    ["s", "n", "icol", ".com"],
    `menu mark letters at ${at}ms`,
  );
  for (const letter of sample.menu) {
    assert.equal(letter.opacity, "1", `menu "${letter.text}" opacity at ${at}ms`);
    assert.equal(letter.visibility, "visible", `menu "${letter.text}" visibility at ${at}ms`);
  }
}

test("on Home the menu mark stays visible at 0.2s, 0.5s, and 1s while the intro runs", async () => {
  const { server, origin } = await serve();
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "no-preference" });
    const response = await page.goto(origin, { waitUntil: "load" });
    assert.equal(response?.status(), 200);
    await page.evaluate(() => {
      document.documentElement.setAttribute("data-wordmark-play", "");
    });
    await page.evaluate(() => new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)));
    }));
    await page.evaluate(() => {
      performance.mark("wordmark-intro");
      document.documentElement.setAttribute("data-wordmark-go", "");
    });
    const samples = new Map();
    for (const at of [200, 500, 1000]) {
      await page.waitForFunction((ms) => {
        const start = performance.getEntriesByName("wordmark-intro")[0];
        return start !== undefined && performance.now() - start.startTime >= ms;
      }, at);
      samples.set(at, await readMarks(page));
    }
    for (const at of [200, 500, 1000]) {
      const sample = samples.get(at);
      assert.ok(sample);
      assertMenuVisible(sample, at);
      assert.equal(sample.playDisplay, "flex", `hero play layer at ${at}ms`);
      for (const letter of sample.hero) {
        assert.equal(letter.opacity, "0", `hero "${letter.text}" stays hidden for the intro at ${at}ms`);
      }
    }
    assert.equal(samples.get(200)?.firstLeaveOpacity, "1");
    assert.equal(samples.get(1000)?.firstLeaveOpacity, "0");
  } finally {
    await browser?.close();
    await close(server);
  }
});

test("reduced motion keeps the menu mark and the hero mark fully visible", async () => {
  const { server, origin } = await serve();
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
    await page.goto(origin, { waitUntil: "load" });
    await page.evaluate(() => {
      document.documentElement.setAttribute("data-wordmark-play", "");
      document.documentElement.setAttribute("data-wordmark-go", "");
    });
    const sample = await readMarks(page);
    assertMenuVisible(sample, 0);
    assert.equal(sample.playDisplay, "none");
    for (const letter of sample.hero) {
      assert.equal(letter.opacity, "1", `reduced-motion hero "${letter.text}"`);
      assert.equal(letter.visibility, "visible");
    }
  } finally {
    await browser?.close();
    await close(server);
  }
});
