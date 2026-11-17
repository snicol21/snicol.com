import assert from "node:assert/strict";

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
