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

const titleWidths = [320, 360, 375];

function expectedTitleLines(width) {
  return width < 23 * 16 ? ["The design catalog", "for @snicol/ui"] : ["The design catalog for @snicol/ui"];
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

  for (const width of titleWidths) {
    await page.setViewportSize({ width, height: 812 });
    for (const path of paths) {
      await page.goto(new URL(path, standaloneDesignOrigin).href, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const metrics = await page.evaluate(() => {
        const title = document.getElementById("catalog-title");
        if (!title) return null;
        const style = getComputedStyle(title);
        const textNode = [...title.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
        const text = textNode?.textContent ?? "";
        const lines = [];
        let start = 0;
        let currentTop = null;
        if (textNode) {
          for (let index = 0; index < text.length; index += 1) {
            const charRange = document.createRange();
            charRange.setStart(textNode, index);
            charRange.setEnd(textNode, index + 1);
            const rect = charRange.getClientRects()[0];
            if (!rect) continue;
            if (currentTop === null) currentTop = rect.top;
            if (Math.abs(rect.top - currentTop) > 1) {
              lines.push(text.slice(start, index).trim());
              start = index;
              currentTop = rect.top;
            }
          }
          lines.push(text.slice(start).trim());
        }
        const range = document.createRange();
        range.selectNodeContents(title);
        const doc = document.documentElement;
        return {
          lines: lines.filter(Boolean),
          lineWidths: [...range.getClientRects()].map((rect) => rect.width),
          titleScrollWidth: title.scrollWidth,
          titleClientWidth: title.clientWidth,
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          fontSize: style.fontSize,
          whiteSpace: style.whiteSpace,
          textWrap: style.textWrap,
        };
      });
      if (!metrics) continue;
      if (!titled.includes(path)) titled.push(path);
      const lines = expectedTitleLines(width);
      const label = `${path} at ${width}px`;
      assert.deepEqual(metrics.lines, lines, `${label} lines`);
      assert.equal(
        metrics.lines.filter((line) => line.includes("@snicol/ui")).length,
        1,
        `${label} splits @snicol/ui`,
      );
      assert.equal(metrics.whiteSpace, width < 23 * 16 ? "normal" : "nowrap", label);
      assert.equal(metrics.textWrap, width < 23 * 16 ? "balance" : "nowrap", label);
      assert.equal(metrics.fontSize, width < 23 * 16 ? "32px" : "24px", label);
      assert.ok(
        metrics.titleScrollWidth <= metrics.titleClientWidth,
        `${label} title overflows its column: ${metrics.titleScrollWidth} > ${metrics.titleClientWidth}`,
      );
      for (const lineWidth of metrics.lineWidths) {
        assert.ok(
          lineWidth <= metrics.titleClientWidth,
          `${label} line is wider than its column: ${lineWidth} > ${metrics.titleClientWidth}`,
        );
      }
      assert.ok(
        metrics.scrollWidth <= metrics.clientWidth,
        `${label} page overflows: ${metrics.scrollWidth} > ${metrics.clientWidth}`,
      );
      console.log(
        `${label}: ${metrics.lines.length} line(s), ${metrics.fontSize}, column ${metrics.titleClientWidth}px, lines ${metrics.lineWidths
          .map((lineWidth) => Math.round(lineWidth))
          .join("/")}px, scroll ${metrics.scrollWidth}/${metrics.clientWidth}`,
      );
    }
  }

  assert.ok(titled.length > 0, "No Design page rendered #catalog-title");
  console.log(`Catalog title fits at 320, 360, and 375 on ${titled.join(", ")}`);
} finally {
  await browser.close();
}
