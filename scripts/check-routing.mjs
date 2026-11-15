import assert from "node:assert/strict";

const base = process.env.ROUTING_ORIGIN ?? "http://localhost:3002";

async function check(path, status, text, contentType) {
  const response = await fetch(new URL(path, base));
  assert.equal(response.status, status, `${path} returned ${response.status}`);
  if (contentType) assert.match(response.headers.get("content-type") ?? "", contentType, path);
  if (text) assert.match(await response.text(), text, path);
  console.log(`${response.status} ${path}`);
}

async function checkRedirect(path, status, location) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, status, `${path} returned ${response.status}`);
  assert.equal(response.headers.get("location"), location, path);
  console.log(`${response.status} ${path} -> ${location}`);
}

await checkRedirect("/work", 307, "/portfolio");
await checkRedirect("/work?from=alias", 307, "/portfolio?from=alias");
const followed = await fetch(new URL("/work", base));
assert.equal(followed.status, 200, `/work followed to ${followed.status}`);
assert.equal(new URL(followed.url).pathname, "/portfolio");
assert.match(await followed.text(), /Useful things, made with care/);
console.log(`200 /work followed to ${new URL(followed.url).pathname}`);

await check("/", 200, /Snicol/, /text\/html/);
await check("/design", 200, /The design catalog for @snicol\/ui/, /text\/html/);
await check("/design/catalog/toggle-group", 200, /Toggle Group/, /text\/html/);
await check("/design/registry-proof", 200, /Package import and local copy/, /text\/html/);
await check("/design/not-found", 404, null, /text\/html/);
await check("/portfolio", 200, /Useful things, made with care/, /text\/html/);
await check("/portfolio/projects/example", 200, /Field Notes/, /text\/html/);
await check("/portfolio/seed-mark.svg", 200, /<svg/, /image\/svg/);
await check("/portfolio/not-found", 404, null, /text\/html/);
await check("/work/projects/example", 404, null, /text\/html/);
await check("/not-found", 404, null, /text\/html/);
await check("/portfolio-not-a-route", 404, null, /text\/html/);
await check("/design-not-a-route", 404, null, /text\/html/);

const robots = await fetch(new URL("/robots.txt", base));
assert.equal(robots.status, 200, `/robots.txt returned ${robots.status}`);
assert.match(robots.headers.get("content-type") ?? "", /^text\/plain\b/, "/robots.txt");
assert.equal(await robots.text(), "User-Agent: *\nAllow: /\n");
console.log("200 /robots.txt");

const home = await (await fetch(new URL("/", base))).text();
const design = await (await fetch(new URL("/design", base))).text();
const portfolio = await (await fetch(new URL("/portfolio", base))).text();
assert.match(home, /href="\/portfolio"/);
assert.match(portfolio, /href="\/"/);
assert.match(portfolio, /href="\/portfolio\/projects\/example"/);
assert.match(portfolio, /<img[^>]+src="\/portfolio\/seed-mark\.svg"/);
for (const [html, prefix] of [[home, "/"], [design, "/design/"], [portfolio, "/portfolio/"]]) {
  const asset = html.match(/href="(\/(?:(?:design|portfolio)\/)?_next\/static\/[^"]+\.css)"/)?.[1];
  assert.ok(asset?.startsWith(prefix), `CSS asset must use ${prefix}`);
  await check(asset, 200, null, /text\/css/);
}
console.log("Cross-app anchors, project link, and next/image asset path verified");
