import assert from "node:assert/strict";

const base = process.env.ROUTING_ORIGIN ?? "http://localhost:3002";

function assertIconLink(html, page, { rel, href, attr }) {
  const links = html.match(/<link\b[^>]*>/g) ?? [];
  const hits = links.filter((tag) => {
    const relValue = tag.match(/\brel="([^"]*)"/)?.[1];
    const hrefValue = tag.match(/\bhref="([^"]*)"/)?.[1];
    if (relValue !== rel || hrefValue !== href) return false;
    return attr ? tag.includes(attr) : true;
  });
  assert.equal(hits.length, 1, `${page} ${rel} ${href} found ${hits.length}: ${hits.join(" | ")}`);
  const prefixed = links.filter((tag) =>
    /href="\/(?:portfolio|design)\/(?:favicon|apple-touch-icon|site\.webmanifest|icon-)/.test(tag),
  );
  assert.equal(prefixed.length, 0, `${page} prefixed an icon href: ${prefixed.join(" | ")}`);
}

async function check(path, status, text, contentType) {
  const response = await fetch(new URL(path, base));
  assert.equal(response.status, status, `${path} returned ${response.status}`);
  if (contentType) assert.match(response.headers.get("content-type") ?? "", contentType, path);
  if (text) assert.match(await response.text(), text, path);
  console.log(`${response.status} ${path}`);
}

function decodeText(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&#39;", "'")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"');
}

function documentTitle(html) {
  const match = html.match(/<title>([^<]*)<\/title>/);
  assert.ok(match, "missing document title");
  return decodeText(match[1]);
}

function socialTitle(html, key) {
  const tags = html.match(/<meta\b[^>]*>/g) ?? [];
  const attr = key.startsWith("og:") ? "property" : "name";
  const hits = tags.filter((tag) => tag.includes(`${attr}="${key}"`));
  assert.equal(hits.length, 1, `${key} found ${hits.length}: ${hits.join(" | ")}`);
  const content = hits[0].match(/\bcontent="([^"]*)"/)?.[1];
  assert.ok(content, `${key} is missing content`);
  return decodeText(content);
}

function assertDocumentTitle(html, title, path) {
  assert.equal(documentTitle(html), title, path);
  assert.equal(socialTitle(html, "og:title"), title, `${path} og:title`);
  assert.equal(socialTitle(html, "twitter:title"), title, `${path} twitter:title`);
}

function requestTarget(location) {
  if (!location || location.startsWith("/")) return location;
  const url = new URL(location);
  return `${url.pathname}${url.search}`;
}

async function checkRedirect(path, status, location) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, status, `${path} returned ${response.status}`);
  assert.equal(requestTarget(response.headers.get("location")), location, path);
  console.log(`${response.status} ${path} -> ${location}`);
}

await check("/", 200, /snicol\.com/, /text\/html/);
await check("/now", 200, /What I(?:'|&#39;|&#x27;)m building/, /text\/html/);
const about = await fetch(new URL("/about", base));
assert.equal(about.status, 200, `/about returned ${about.status}`);
assert.match(about.headers.get("content-type") ?? "", /text\/html/, "/about");
const aboutHtml = await about.text();
assertDocumentTitle(aboutHtml, "About | snicol.com", "/about");
assert.match(aboutHtml, /Principal Platform Engineer/);
assert.match(aboutHtml, /TODO\(spencer\)/);
assert.match(aboutHtml, /href="mailto:spencer\.nicol@gmail\.com"/);
assert.match(aboutHtml, /href="\/portfolio"/);
assert.doesNotMatch(aboutHtml, /href="\/work(?:\/|")/);
console.log("200 /about");
const resume = await fetch(new URL("/resume", base));
assert.equal(resume.status, 200, `/resume returned ${resume.status}`);
assert.match(resume.headers.get("content-type") ?? "", /text\/html/, "/resume");
const resumeHtml = await resume.text();
assertDocumentTitle(resumeHtml, "Resume | snicol.com", "/resume");
assert.match(
  resumeHtml,
  /Software engineer in Salt Lake City with more than a decade of experience building healthcare software/,
);
assert.match(resumeHtml, /href="\/resume\.pdf"/);
assert.doesNotMatch(resumeHtml, /href="\/work(?:\/|")/);
assert.match(resumeHtml, />Download PDF</);
console.log("200 /resume");
const resumePdf = await fetch(new URL("/resume.pdf", base));
assert.equal(resumePdf.status, 200, `/resume.pdf returned ${resumePdf.status}`);
assert.match(resumePdf.headers.get("content-type") ?? "", /application\/pdf/, "/resume.pdf");
const resumePdfBytes = Buffer.from(await resumePdf.arrayBuffer());
const resumePdfPages = resumePdfBytes.toString("latin1").match(/\/Type\s*\/Page(?!s)/g)?.length ?? 0;
assert.ok(resumePdfPages === 1 || resumePdfPages === 2, `/resume.pdf has ${resumePdfPages} pages`);
console.log(`200 /resume.pdf (${resumePdfPages} pages)`);
await check("/design", 200, /The design catalog for @snicol\/ui/, /text\/html/);
await check("/design/catalog/toggle-group", 200, /Toggle Group/, /text\/html/);
await check("/design/registry-proof", 200, /Package import and local copy/, /text\/html/);
const insideMain = "(?:(?!</main>)[\\s\\S])";
const themedNotFound = new RegExp(
  `<main class="not-found">${insideMain}*<h1>Page not found</h1>${insideMain}*<a [^>]*href="/"[^>]*>Home</a>${insideMain}*<a [^>]*href="/portfolio"[^>]*>Portfolio</a>${insideMain}*<a [^>]*href="/design"[^>]*>Design</a>${insideMain}*</main>`,
);

function servedByHome(path) {
  const pathname = new URL(path, "http://localhost").pathname;
  return !["/design", "/portfolio"].some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

async function checkPage(path, text) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, 200, `${path} returned ${response.status}; expected 200 with no redirect`);
  assert.equal(response.headers.get("location"), null, `${path} sent a Location header`);
  assert.match(response.headers.get("content-type") ?? "", /text\/html/, path);
  assert.match(await response.text(), text, path);
  console.log(`200 ${path}`);
}

async function checkNotFound(path, options = {}) {
  const started = performance.now();
  let response;
  try {
    response = await fetch(new URL(path, base), {
      redirect: "manual",
      signal: options.maxSeconds ? AbortSignal.timeout(options.maxSeconds * 1000) : undefined,
    });
  } catch (error) {
    const seconds = ((performance.now() - started) / 1000).toFixed(2);
    const reason = error instanceof Error ? error.name : "error";
    assert.fail(`${path} failed after ${seconds}s (${reason})`);
  }
  assert.equal(response.status, 404, `${path} returned ${response.status}; expected 404 with no redirect`);
  assert.equal(response.headers.get("location"), null, `${path} sent a Location header`);
  assert.match(response.headers.get("content-type") ?? "", /text\/html/, path);
  const html = await response.text();
  const seconds = (performance.now() - started) / 1000;
  if (options.maxSeconds !== undefined) {
    assert.ok(seconds < options.maxSeconds, `${path} took ${seconds.toFixed(2)}s`);
  }
  assert.match(html, themedNotFound, `${path} did not render the themed 404`);
  assert.doesNotMatch(html, /Back to home/, `${path} still uses the old home button`);
  assertDocumentTitle(html, "Not found | snicol.com", path);
  assert.doesNotMatch(html, /aria-current="page"/, `${path} marks a current nav item`);
  if (servedByHome(path)) {
    const asset = html.match(/href="(\/(?:(?:design|portfolio)\/)?_next\/static\/[^"]+\.css)"/)?.[1];
    assert.ok(asset?.startsWith("/_next/"), `${path} did not reach Home (${asset ?? "no stylesheet"})`);
  }
  console.log(options.maxSeconds === undefined ? `404 ${path}` : `404 ${path} in ${seconds.toFixed(2)}s`);
}

await checkNotFound("/design/not-found");
await checkPage("/portfolio", /Useful things, made with care/);
await checkPage("/portfolio/automated-insights", /Automated Insights/);
await checkPage("/portfolio/design-system", /Mayo Clinic Platform design system/);
await checkPage("/portfolio/admin-console", /Admin Console/);
await checkPage("/portfolio/clabsi", /Catching bloodstream infections sooner/);
await checkPage("/portfolio/hcposh", /HCPosh/);
await checkPage("/portfolio/snicol-com", /This site/);
await checkNotFound("/portfolio/not-a-project");
await checkNotFound("/portfolio/not-a-slug");
await checkNotFound("/portfolio/not-found");
await checkNotFound("/work");
await checkNotFound("/work?from=alias");
await checkNotFound("/work/automated-insights");
await checkNotFound("/work/projects/example");
await checkNotFound("/not-found");
await checkNotFound("/nope");
await checkNotFound("/articles", { maxSeconds: 3 });
await checkNotFound("/portfolio/nope");
await checkNotFound("/design/nope");
await checkNotFound("/design/catalog/nope");
await checkNotFound("/portfolio-not-a-route");
await checkNotFound("/design-not-a-route");

const robots = await fetch(new URL("/robots.txt", base));
assert.equal(robots.status, 200, `/robots.txt returned ${robots.status}`);
assert.match(robots.headers.get("content-type") ?? "", /^text\/plain\b/, "/robots.txt");
assert.equal(
  await robots.text(),
  "User-Agent: *\nAllow: /\nDisallow: /login\nDisallow: /admin\nDisallow: /api\nSitemap: https://snicol.com/sitemap.xml\n",
);
console.log("200 /robots.txt");

const sitemapPaths = [
  "/",
  "/portfolio",
  "/design",
  "/about",
  "/now",
  "/resume",
  "/portfolio/automated-insights",
  "/portfolio/design-system",
  "/portfolio/admin-console",
  "/portfolio/clabsi",
  "/portfolio/hcposh",
  "/portfolio/snicol-com",
  "/design/motion",
  "/design/registry-proof",
  "/design/catalog/button",
  "/design/catalog/card",
  "/design/catalog/badge",
  "/design/catalog/separator",
  "/design/catalog/tabs",
  "/design/catalog/toggle-group",
  "/design/catalog/tooltip",
];
const sitemapResponse = await fetch(new URL("/sitemap.xml", base));
assert.equal(sitemapResponse.status, 200, `/sitemap.xml returned ${sitemapResponse.status}`);
assert.match(sitemapResponse.headers.get("content-type") ?? "", /^application\/xml\b/, "/sitemap.xml");
const sitemapXml = await sitemapResponse.text();
assert.doesNotMatch(sitemapXml, /<lastmod>/, "/sitemap.xml lastmod");
const locs = [...sitemapXml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1]);
assert.deepEqual(
  locs,
  sitemapPaths.map((path) => new URL(path, "https://snicol.com").href),
  "/sitemap.xml",
);
console.log(`200 /sitemap.xml (${locs.length} urls)`);

const session = await fetch(new URL("/api/session", base), { cache: "no-store" });
assert.equal(session.status, 200, `/api/session returned ${session.status}`);
assert.match(session.headers.get("content-type") ?? "", /^application\/json\b/, "/api/session");
assert.equal(session.headers.get("cache-control"), "no-store", "/api/session cache");
assert.equal(await session.text(), '{"signedIn":false}');
console.log("200 /api/session");

await check("/login", 200, /<h1[^>]*>Sign in<\/h1>/, /text\/html/);
await checkRedirect("/admin", 307, "/login?next=%2Fadmin");
await checkRedirect("/admin/notes", 307, "/login?next=%2Fadmin%2Fnotes");

await check("/favicon.ico", 200, null, /^image\/(?:x-icon|vnd\.microsoft\.icon)\b/);
await check("/favicon.svg", 200, /prefers-color-scheme:\s*dark/, /^image\/svg\+xml\b/);
await check("/favicon-32.png", 200, null, /^image\/png\b/);
await check("/apple-touch-icon.png", 200, null, /^image\/png\b/);
await check("/icon-192.png", 200, null, /^image\/png\b/);
await check("/icon-512.png", 200, null, /^image\/png\b/);
await check("/icon-maskable-192.png", 200, null, /^image\/png\b/);
await check("/icon-maskable-512.png", 200, null, /^image\/png\b/);
const manifest = await fetch(new URL("/site.webmanifest", base));
assert.equal(manifest.status, 200, `/site.webmanifest returned ${manifest.status}`);
assert.match(manifest.headers.get("content-type") ?? "", /^application\/(?:manifest\+json|json)\b/, "/site.webmanifest");
const manifestBody = await manifest.json();
assert.equal(manifestBody.theme_color, "#3b3bf0", "/site.webmanifest theme_color");
assert.deepEqual(
  manifestBody.icons,
  [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
    { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
  "/site.webmanifest icons",
);
console.log("200 /site.webmanifest");

const home = await (await fetch(new URL("/", base))).text();
const design = await (await fetch(new URL("/design", base))).text();
const portfolio = await (await fetch(new URL("/portfolio", base))).text();
for (const [page, html] of [["/", home], ["/portfolio", portfolio], ["/design", design]]) {
  const iconTags = (html.match(/<link\b[^>]*>/g) ?? []).filter((tag) =>
    /\brel="(?:shortcut icon|icon|apple-touch-icon|manifest)"/.test(tag),
  );
  assert.equal(iconTags.length, 4, `${page} icon links:\n${iconTags.join("\n")}`);
  assert.deepEqual(
    iconTags.map((tag) => `${tag.match(/\brel="([^"]*)"/)?.[1]} ${tag.match(/\bhref="([^"]*)"/)?.[1]}`),
    [
      "icon /favicon.svg",
      "icon /favicon.ico",
      "apple-touch-icon /apple-touch-icon.png",
      "manifest /site.webmanifest",
    ],
    `${page} icon link order`,
  );
  assertIconLink(html, page, { rel: "icon", href: "/favicon.svg", attr: 'type="image/svg+xml"' });
  assertIconLink(html, page, { rel: "icon", href: "/favicon.ico", attr: 'sizes="any"' });
  assertIconLink(html, page, {
    rel: "apple-touch-icon",
    href: "/apple-touch-icon.png",
    attr: 'sizes="180x180"',
  });
  assertIconLink(html, page, { rel: "manifest", href: "/site.webmanifest" });
}
console.log("Icon links on /, /portfolio, and /design use root-absolute hrefs");
assert.match(home, /href="\/portfolio"/);
assert.doesNotMatch(home, /href="\/work(?:\/|")/);
assert.doesNotMatch(portfolio, /href="\/work(?:\/|")/);
assert.doesNotMatch(design, /href="\/work(?:\/|")/);
assert.match(home, /href="\/about"/);
assert.match(home, /href="\/now"/);
assert.match(home, /href="\/login"/);
assert.doesNotMatch(home, /href="\/admin"/);
assert.match(portfolio, /href="\/login"/);
assert.doesNotMatch(portfolio, /href="\/admin"/);
assert.match(design, /href="\/login"/);
assert.doesNotMatch(design, /href="\/admin"/);
assert.match(portfolio, /href="\/"/);
assert.match(portfolio, /href="\/portfolio\/automated-insights"/);
assert.doesNotMatch(portfolio, /seed-mark\.svg/);
for (const [html, prefix] of [[home, "/"], [design, "/design/"], [portfolio, "/portfolio/"]]) {
  const asset = html.match(/href="(\/(?:(?:design|portfolio)\/)?_next\/static\/[^"]+\.css)"/)?.[1];
  assert.ok(asset?.startsWith(prefix), `CSS asset must use ${prefix}`);
  await check(asset, 200, null, /text\/css/);
}
console.log("Cross-app anchors, project link, and next/image asset path verified");

const pageTitles = [
  ["/", "Spencer Nicol | snicol.com"],
  ["/about", "About | snicol.com"],
  ["/now", "Now | snicol.com"],
  ["/resume", "Resume | snicol.com"],
  ["/login", "Login | snicol.com"],
  ["/portfolio", "Portfolio | snicol.com"],
  ["/portfolio/automated-insights", "Automated Insights | snicol.com"],
  ["/portfolio/design-system", "Mayo Clinic Platform design system | snicol.com"],
  ["/portfolio/admin-console", "Admin Console | snicol.com"],
  ["/portfolio/clabsi", "Catching bloodstream infections sooner | snicol.com"],
  ["/portfolio/hcposh", "HCPosh | snicol.com"],
  ["/portfolio/snicol-com", "This site | snicol.com"],
  ["/design", "Design | snicol.com"],
  ["/design/motion", "Motion | snicol.com"],
  ["/design/registry-proof", "Registry proof | snicol.com"],
  ["/design/catalog/button", "Button | snicol.com"],
  ["/design/catalog/card", "Card | snicol.com"],
  ["/design/catalog/badge", "Badge | snicol.com"],
  ["/design/catalog/separator", "Separator | snicol.com"],
  ["/design/catalog/tabs", "Tabs | snicol.com"],
  ["/design/catalog/toggle-group", "Toggle Group | snicol.com"],
  ["/design/catalog/tooltip", "Tooltip | snicol.com"],
];

for (const [path, title] of pageTitles) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, 200, `${path} returned ${response.status}`);
  assertDocumentTitle(await response.text(), title, path);
  console.log(`title ${path}`);
}
