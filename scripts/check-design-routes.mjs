import assert from "node:assert/strict";
import { chromium } from "playwright";

const standaloneDesignOrigin = process.env.DESIGN_ORIGIN ?? "http://127.0.0.1:43103";

async function check(path, status, text, contentType) {
  const response = await fetch(new URL(path, standaloneDesignOrigin));
  assert.equal(response.status, status, `${path} returned ${response.status}`);
  if (contentType) assert.match(response.headers.get("content-type") ?? "", contentType, path);
  if (text) assert.match(await response.text(), text, path);
  console.log(`${response.status} ${path}`);
}

await check("/design", 200, /The design catalog for @snicol\/ui/, /text\/html/);
await check("/design/catalog/toggle-group", 200, /Toggle Group/, /text\/html/);
await check("/design/registry-proof", 200, /Package import and local copy/, /text\/html/);
await check("/design/motion", 200, /prefers-reduced-motion/, /text\/html/);
const insideMain = "(?:(?!</main>)[\\s\\S])";
const themedNotFound = new RegExp(
  `<main class="not-found">${insideMain}*<h1>Page not found</h1>${insideMain}*<a [^>]*href="/"[^>]*>Home</a>${insideMain}*<a [^>]*href="/portfolio"[^>]*>Portfolio</a>${insideMain}*<a [^>]*href="/design"[^>]*>Design</a>${insideMain}*</main>`,
);

async function checkNotFound(path) {
  const response = await fetch(new URL(path, standaloneDesignOrigin));
  assert.equal(response.status, 404, `${path} returned ${response.status}`);
  assert.match(response.headers.get("content-type") ?? "", /text\/html/, path);
  const html = await response.text();
  assert.match(html, themedNotFound, path);
  assert.doesNotMatch(html, /aria-current="page"/, `${path} marks a current nav item`);
  console.log(`404 ${path}`);
}

await checkNotFound("/design/not-a-real-route");
await checkNotFound("/design/catalog/nope");

const overview = await (await fetch(new URL("/design", standaloneDesignOrigin))).text();
const asset = overview.match(/href="(\/design\/_next\/static\/[^"]+\.css)"/)?.[1];
assert.ok(asset, "Expected a /design-scoped CSS asset link on the overview page");
await check(asset, 200, null, /text\/css/);

console.log("Design app base path, nested catalog route, asset, and 404 verified");

function designPath(href) {
  if (!href?.startsWith("/")) return null;
  const path = href.split(/[?#]/)[0];
  if (path === "/design" || path.startsWith("/design/")) return path;
  if (path === "/motion" || path === "/registry-proof" || path.startsWith("/catalog/")) return `/design${path}`;
  return null;
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  await page.addInitScript(() => {
    window.localStorage.setItem("snicol-design-theme", "light");
    window.sessionStorage.setItem("snicol-wordmark-seen", "1");
  });
  await page.goto(new URL("/design", standaloneDesignOrigin).href, { waitUntil: "load" });
  const hrefs = await page.locator("a[href]").evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute("href")),
  );
  const paths = [...new Set(["/design", ...hrefs.map(designPath).filter(Boolean)])];
  const titled = [];

  for (const path of paths) {
    await page.goto(new URL(path, standaloneDesignOrigin).href, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const metrics = await page.evaluate(() => {
      const title = document.getElementById("catalog-title");
      if (!title) return null;
      const range = document.createRange();
      range.selectNodeContents(title);
      const box = title.getBoundingClientRect();
      const doc = document.documentElement;
      return {
        text: title.textContent,
        lineCount: range.getClientRects().length,
        titleWidth: box.width,
        titleScrollWidth: title.scrollWidth,
        titleClientWidth: title.clientWidth,
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        fontSize: getComputedStyle(title).fontSize,
        whiteSpace: getComputedStyle(title).whiteSpace,
      };
    });
    if (!metrics) continue;
    titled.push(path);
    assert.equal(metrics.whiteSpace, "nowrap", `${path} catalog title wraps`);
    assert.equal(metrics.lineCount, 1, `${path} catalog title is ${metrics.lineCount} lines: ${metrics.text}`);
    assert.ok(
      metrics.titleScrollWidth <= metrics.titleClientWidth,
      `${path} catalog title overflows its box: ${metrics.titleScrollWidth} > ${metrics.titleClientWidth}`,
    );
    assert.ok(
      metrics.titleWidth <= metrics.clientWidth,
      `${path} catalog title is wider than the viewport: ${metrics.titleWidth} > ${metrics.clientWidth}`,
    );
    assert.ok(
      metrics.scrollWidth <= metrics.clientWidth,
      `${path} overflows at 375px: ${metrics.scrollWidth} > ${metrics.clientWidth}`,
    );
    console.log(
      `${path} catalog title 1 line, ${metrics.fontSize}, ${Math.round(metrics.titleWidth)}px in ${metrics.clientWidth}px`,
    );
  }

  assert.ok(titled.length > 0, "No Design page rendered #catalog-title");
  console.log(`Catalog title stays on one line at 375px on ${titled.join(", ")}`);
} finally {
  await browser.close();
}
