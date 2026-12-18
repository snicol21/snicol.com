import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";

const root = new URL("..", import.meta.url).pathname;

const pageHtml = `<!doctype html><html lang="en"><head>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
<link rel="stylesheet" href="/packages/ui/src/styles/theme.css" />
<style>
  body { margin: 0; background: #fbfaf7; }
  main { display: grid; gap: 24px; width: min(720px, 100%); margin: 0 auto; padding: 32px 16px 64px; }
  .directory-card, .work-card {
    display: flex;
    min-height: 96px;
    border-radius: 16px;
    color: inherit;
    text-decoration: none;
  }
  .directory-card-frame, .work-card {
    border: 1px solid #e4e0d8;
    background: #fff;
  }
  .directory-card-frame { display: block; flex: 1; padding: 24px; border-radius: inherit; }
  .work-card { padding: 16px; }
  .directory-card-mark { display: block; width: 96px; height: 96px; }
</style></head><body>
<main>
  <a class="directory-card snicol-lift snicol-press snicol-card-lift" href="/about"><span class="directory-card-frame"><span class="directory-card-mark" data-booped="false">Art</span></span></a>
  <a class="directory-card snicol-lift snicol-press snicol-card-lift" href="/now" id="neighbor"><span class="directory-card-frame">Now</span></a>
  <a class="work-card snicol-lift snicol-press snicol-card-lift" href="/portfolio/snicol-com">This site</a>
  <a class="work-card snicol-lift snicol-press snicol-card-lift" href="/portfolio/other" id="work-neighbor">Other</a>
</main>
<script>
document.addEventListener("click", (event) => {
  if (event.target instanceof Element && event.target.closest("a")) event.preventDefault();
}, true);
</script>
</body></html>`;

const types = new Map([[".css", "text/css"], [".woff2", "font/woff2"]]);

function serve() {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(pageHtml);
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

function box(page, selector) {
  return page.locator(selector).evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
  });
}

test("cards lift 2px with an opacity shadow and press to 0.97", async () => {
  const { server, origin } = await serve();
  const browser = await chromium.launch();
  try {
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ colorScheme: theme, viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      await page.goto(origin);
      await page.evaluate((name) => {
        if (name === "dark") document.documentElement.dataset.theme = "dark";
        else delete document.documentElement.dataset.theme;
      }, theme);
      const before = {
        neighbor: await box(page, "#neighbor"),
        work: await box(page, "#work-neighbor"),
      };
      await page.hover(".directory-card");
      await page.waitForFunction(() => {
        const card = document.querySelector(".directory-card");
        const after = getComputedStyle(card, "::after");
        const cardStyle = getComputedStyle(card);
        return (
          cardStyle.transform === "matrix(1, 0, 0, 1, 0, -2)" &&
          after.opacity === "1" &&
          after.transitionProperty === "opacity" &&
          cardStyle.transitionProperty === "transform, background-color, color"
        );
      });
      const during = {
        neighbor: await box(page, "#neighbor"),
        work: await box(page, "#work-neighbor"),
      };
      assert.deepEqual(during, before, `${theme} hover moves a neighbour`);
      await page.mouse.move(0, 0);
      await page.waitForFunction(() => {
        const card = document.querySelector(".directory-card");
        const after = getComputedStyle(card, "::after");
        const transform = getComputedStyle(card).transform;
        return (transform === "none" || transform === "matrix(1, 0, 0, 1, 0, 0)") && after.opacity === "0";
      });
      await page.hover(".work-card");
      await page.mouse.down();
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".work-card")).transform === "matrix(0.97, 0, 0, 0.97, 0, 0)");
      await page.mouse.up();
      await page.waitForFunction(() => {
        const transform = getComputedStyle(document.querySelector(".work-card")).transform;
        return transform === "matrix(1, 0, 0, 1, 0, -2)";
      });
      await context.close();
    }

    const reduced = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } });
    const reducedPage = await reduced.newPage();
    await reducedPage.goto(origin);
    await reducedPage.hover(".directory-card");
    await reducedPage.waitForFunction(() => {
      const card = document.querySelector(".directory-card");
      const after = getComputedStyle(card, "::after");
      return getComputedStyle(card).transform === "none" && after.opacity === "1" && after.transitionDuration === "0.12s";
    });
    await reduced.close();

    const touch = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 375, height: 812 },
    });
    const touchPage = await touch.newPage();
    await touchPage.goto(origin);
    const media = await touchPage.evaluate(() => ({
      hover: matchMedia("(hover: hover)").matches,
      fine: matchMedia("(pointer: fine)").matches,
    }));
    assert.equal(media.hover, false);
    assert.equal(media.fine, false);
    await touchPage.hover(".directory-card");
    await touchPage.waitForFunction(() => {
      const card = document.querySelector(".directory-card");
      const after = getComputedStyle(card, "::after");
      return getComputedStyle(card).transform === "none" && after.opacity === "0";
    });
    await touch.close();
  } finally {
    await browser.close();
    server.close();
  }
});
