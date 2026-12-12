import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const pendingSource = readFileSync(new URL("../packages/ui/src/navigation-pending.ts", import.meta.url), "utf8");
const delayMatch = /export const pendingDelayMs = (\d+);/.exec(pendingSource);
assert.ok(delayMatch, "pendingDelayMs is missing");
const pendingDelayMs = Number(delayMatch[1]);
assert.equal(pendingDelayMs, 250);

const restColor = {
  light: "rgb(17, 20, 26)",
  dark: "rgb(230, 232, 236)",
};
const copperColor = {
  light: "rgb(180, 70, 31)",
  dark: "rgb(255, 154, 107)",
};

const pageHtml = `<!doctype html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/motion.css" />
    <style>
      .work-card,
      .directory-card { color: var(--card-foreground); text-decoration: none; }
      .work-card h2,
      .directory-card-title { margin: 0; font: inherit; }
    </style>
  </head>
  <body>
    <a class="work-card" href="/held-work"><h2>Field notes</h2></a>
    <a class="directory-card" href="/held-home"><span class="directory-card-title">Blog</span></a>
    <script>
      document.addEventListener("click", (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const anchor = target?.closest("a.work-card, a.directory-card");
        if (!(anchor instanceof HTMLAnchorElement)) return;
        event.preventDefault();
        anchor.dataset.heldAt = String(performance.now());
      }, true);
    </script>
  </body>
</html>`;

const types = new Map([
  [".css", "text/css"],
  [".html", "text/html; charset=utf-8"],
]);

function serve() {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(pageHtml);
      return;
    }
    const relative = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, "");
    const path = join(root, relative);
    const rootPrefix = root.endsWith(sep) ? root : `${root}${sep}`;
    if (relative.startsWith("..") || (path !== root && !path.startsWith(rootPrefix))) {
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
  return new Promise((resolveServer) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("pending card fixture has no port");
      resolveServer({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

function close(server) {
  return new Promise((resolveClose, reject) => {
    server.close((error) => (error ? reject(error) : resolveClose()));
  });
}

async function markPending(page, selector) {
  await page.locator(selector).click();
  await page.waitForFunction(
    ([wanted, threshold]) => {
      const card = document.querySelector(wanted);
      if (!(card instanceof HTMLElement)) return false;
      const started = Number(card.dataset.heldAt);
      if (!Number.isFinite(started)) return false;
      const age = performance.now() - started;
      if (age < threshold) return false;
      card.dataset.pendingAge = String(Math.round(age));
      card.setAttribute("data-pending", "true");
      return true;
    },
    [selector, pendingDelayMs],
  );
  const age = Number(await page.locator(selector).getAttribute("data-pending-age"));
  assert.ok(age >= pendingDelayMs, `${selector} pending at ${age}ms`);
  assert.equal(new URL(page.url()).pathname, "/", `${selector} left the page`);
}

test("pending card titles stay the rest foreground color", async () => {
  const { server, origin } = await serve();
  const browser = await chromium.launch();
  try {
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ colorScheme: theme });
      const page = await context.newPage({ viewport: { width: 1280, height: 800 } });
      await page.goto(origin, { waitUntil: "domcontentloaded" });
      await page.locator(".work-card h2").waitFor();
      await page.evaluate((choice) => {
        document.documentElement.dataset.theme = choice;
      }, theme);
      const sheets = await page.evaluate(() => [...document.styleSheets].map((sheet) => sheet.href ?? ""));
      assert.ok(sheets.some((href) => href.endsWith("/packages/ui/src/styles/motion.css")), "motion.css did not load");
      await page.waitForFunction(
        ([selector, expected]) => {
          const node = document.querySelector(selector);
          return node instanceof Element && getComputedStyle(node).color === expected;
        },
        [".work-card h2", restColor[theme]],
      );

      const workRest = await page.locator(".work-card h2").evaluate((node) => getComputedStyle(node).color);
      const directoryRest = await page.locator(".directory-card-title").evaluate((node) => getComputedStyle(node).color);
      assert.equal(workRest, restColor[theme], `${theme} work rest ${workRest}`);
      assert.equal(directoryRest, restColor[theme], `${theme} directory rest ${directoryRest}`);

      await markPending(page, ".work-card");
      await markPending(page, ".directory-card");
      const workPending = await page.locator(".work-card[data-pending] h2").evaluate((node) => getComputedStyle(node).color);
      const directoryPending = await page
        .locator(".directory-card[data-pending] .directory-card-title")
        .evaluate((node) => getComputedStyle(node).color);
      assert.equal(workPending, restColor[theme], `${theme} work pending ${workPending}`);
      assert.equal(directoryPending, restColor[theme], `${theme} directory pending ${directoryPending}`);
      assert.notEqual(workPending, copperColor[theme], `${theme} work title turned copper`);
      assert.notEqual(directoryPending, copperColor[theme], `${theme} directory title turned copper`);
      await context.close();
    }
  } finally {
    await browser.close();
    await close(server);
  }
});
