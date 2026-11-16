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
await check("/design/wasatch", 200, /Wasatch mountains/, /text\/html/);
const themedNotFound =
  /<main class="not-found">[\s\S]*?<h1>Page not found<\/h1>[\s\S]*?That page isn(?:'|&#39;|&#x27;)t here\. It may have moved, or the link has a typo\.[\s\S]*?<a [^>]*href="\/"[^>]*>Back to home<\/a>/;
const missing = await fetch(new URL("/design/not-a-real-route", standaloneDesignOrigin));
assert.equal(missing.status, 404, `/design/not-a-real-route returned ${missing.status}`);
assert.match(missing.headers.get("content-type") ?? "", /text\/html/);
const missingHtml = await missing.text();
assert.match(missingHtml, themedNotFound, "/design/not-a-real-route");
assert.doesNotMatch(missingHtml, /aria-current="page"/, "design 404 marks a current nav item");
console.log("404 /design/not-a-real-route");

const overview = await (await fetch(new URL("/design", standaloneDesignOrigin))).text();
const asset = overview.match(/href="(\/design\/_next\/static\/[^"]+\.css)"/)?.[1];
assert.ok(asset, "Expected a /design-scoped CSS asset link on the overview page");
await check(asset, 200, null, /text\/css/);

console.log("Design app base path, nested catalog route, asset, and 404 verified");
