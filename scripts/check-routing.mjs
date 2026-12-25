import assert from "node:assert/strict";
import { owner } from "./routes.mjs";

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
    /href="\/(?:portfolio|design|content-static)\/(?:favicon|apple-touch-icon|site\.webmanifest|icon-|icons\/)/.test(tag),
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
    .replaceAll("&apos;", "'")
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
  const hits = tags.filter((tag) => tag.match(new RegExp(`\\b${attr}="([^"]*)"`))?.[1] === key);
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

{
  const family = await fetch(new URL("/family", base), { redirect: "manual" });
  assert.equal(family.status, 308, `/family returned ${family.status}`);
  assert.equal(family.headers.get("location"), "https://family.snicol.com/", "/family");
  const familyPath = await fetch(new URL("/family/slides", base), { redirect: "manual" });
  assert.equal(familyPath.status, 308, `/family/slides returned ${familyPath.status}`);
  assert.equal(familyPath.headers.get("location"), "https://family.snicol.com/slides", "/family/slides");
}

await check("/", 200, /snicol\.com/, /text\/html/);
await check("/now", 200, /What I(?:'|&#39;|&#x27;)m building/, /text\/html/);
await check("/uses", 200, /software, stack, and workflow/, /text\/html/);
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
  /I(?:'|&#39;|&#x27;)ve spent more than a decade building software in healthcare/,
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
  return owner(pathname).name === "home";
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
    const asset = html.match(/href="(\/(?:(?:design|portfolio|content-static)\/)?_next\/static\/[^"]+\.css)"/)?.[1];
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
await checkPage("/portfolio/nicol-family-story", /The Nicol Family Story/);
await checkPage("/portfolio/leisel-rose", /Leisel Rose/);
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
  "User-Agent: *\nAllow: /\nDisallow: /login\nDisallow: /admin\nDisallow: /account\nDisallow: /cms\nDisallow: /notes\nDisallow: /journal\nDisallow: /api\nSitemap: https://snicol.com/sitemap.xml\nSitemap: https://snicol.com/blog/sitemap.xml\n",
);
console.log("200 /robots.txt");

const sitemapPaths = [
  "/",
  "/portfolio",
  "/blog",
  "/design",
  "/til",
  "/cli",
  "/about",
  "/now",
  "/uses",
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
assert.equal(session.headers.get("cache-control"), "private, no-store", "/api/session cache");
assert.match(session.headers.get("vary") ?? "", /\bcookie\b/i, "/api/session vary");
assert.equal(await session.text(), '{"signedIn":false}');
console.log("200 /api/session");

await check("/login", 200, /<h1[^>]*>Sign in<\/h1>/, /text\/html/);
await checkRedirect("/admin", 307, "/login?next=%2Fadmin");
await checkRedirect("/admin/notes", 307, "/login?next=%2Fadmin%2Fnotes");

await check("/til", 200, /Today I Learned/, /text\/html/);
const blogResponse = await fetch(new URL("/blog", base), { redirect: "manual" });
assert.equal(blogResponse.status, 200, `/blog returned ${blogResponse.status}`);
assert.equal(blogResponse.headers.get("location"), null, "/blog sent a Location header");
assert.match(blogResponse.headers.get("content-type") ?? "", /text\/html/, "/blog");
const blog = await blogResponse.text();
assert.match(blog, /<h1[^>]*>Blog<\/h1>/);
assert.match(blog, /No posts yet\.|Big O Notation|FAKE DEMO: The quick brown fox files a post/);
assert.doesNotMatch(blog, /Nothing published yet|Posts from the work/);
assert.doesNotMatch(blog, /FAKE DEMO DRAFT/);
assert.match(blog, /class="site-shell-route[^"]*"[^>]*>[\s\S]*?Portfolio[\s\S]*?Blog[\s\S]*?Design/);
console.log("200 /blog");
const missingPost = await fetch(new URL("/blog/not-a-real-post", base), { redirect: "manual" });
assert.equal(missingPost.status, 404, `/blog/not-a-real-post returned ${missingPost.status}`);
assert.equal(missingPost.headers.get("location"), null, "/blog/not-a-real-post sent a Location header");
const missingPostHtml = await missingPost.text();
assert.match(missingPostHtml, /Page not found/);
assert.match(missingPostHtml, /Home/);
assert.match(missingPostHtml, /Portfolio/);
assert.match(missingPostHtml, /Design/);
console.log("404 /blog/not-a-real-post");
await checkRedirect("/cms", 307, "/login?next=%2Fcms");

async function checkPrivateRedirect(path) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, 307, `${path} returned ${response.status}`);
  assert.equal(requestTarget(response.headers.get("location")), `/login?next=${encodeURIComponent(path)}`, path);
  const cache = response.headers.get("cache-control") ?? "";
  assert.match(cache, /\bprivate\b/, `${path} cache ${cache}`);
  assert.match(cache, /\bno-store\b/, `${path} cache ${cache}`);
  assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/i, path);
  console.log(`307 ${path} private`);
}

await checkPrivateRedirect("/notes");
await checkPrivateRedirect("/notes/private-entry");
await checkPrivateRedirect("/journal");
await checkPrivateRedirect("/journal/private-entry");

const rss = await fetch(new URL("/blog/rss.xml", base));
assert.equal(rss.status, 200, `/blog/rss.xml returned ${rss.status}`);
assert.match(rss.headers.get("content-type") ?? "", /xml/, "/blog/rss.xml");
const rssXml = await rss.text();
assert.match(rssXml, /<rss version="2\.0">/);
assert.match(rssXml, /<channel>/);
assert.doesNotMatch(rssXml, /FAKE DEMO DRAFT/);
console.log("200 /blog/rss.xml");

const blogSitemap = await fetch(new URL("/blog/sitemap.xml", base));
assert.equal(blogSitemap.status, 200, `/blog/sitemap.xml returned ${blogSitemap.status}`);
assert.match(blogSitemap.headers.get("content-type") ?? "", /xml/, "/blog/sitemap.xml");
const blogSitemapXml = await blogSitemap.text();
assert.match(blogSitemapXml, /<urlset[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
assert.match(blogSitemapXml, /<loc>https:\/\/snicol.com\/blog<\/loc>/);
assert.doesNotMatch(blogSitemapXml, /fake-demo-draft-unsent/);
assert.doesNotMatch(sitemapXml, /\/notes/);
assert.doesNotMatch(sitemapXml, /\/journal/);
assert.doesNotMatch(blogSitemapXml, /\/notes/);
assert.doesNotMatch(blogSitemapXml, /\/journal/);
console.log("200 /blog/sitemap.xml");

const anonymousPosts = await fetch(new URL("/cms/api/posts?draft=true", base));
assert.equal(anonymousPosts.status, 200, `/cms/api/posts returned ${anonymousPosts.status}`);
assert.match(anonymousPosts.headers.get("content-type") ?? "", /json/, "/cms/api/posts");
const anonymousPostsBody = await anonymousPosts.text();
assert.match(anonymousPostsBody, /"docs"\s*:/);
assert.doesNotMatch(anonymousPostsBody, /"_status"\s*:\s*"draft"/);
assert.doesNotMatch(anonymousPostsBody, /FAKE DEMO DRAFT/);
console.log("200 /cms/api/posts");

const anonymousUsers = await fetch(new URL("/cms/api/users", base));
assert.equal(anonymousUsers.status, 403, `/cms/api/users returned ${anonymousUsers.status}`);
console.log("403 /cms/api/users");

const anonymousWrite = await fetch(new URL("/cms/api/posts", base), {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: "{}",
});
assert.equal(anonymousWrite.status, 403, `POST /cms/api/posts returned ${anonymousWrite.status}`);
console.log("403 POST /cms/api/posts");

async function checkPrivateApi(path, init) {
  const response = await fetch(new URL(path, base), { redirect: "manual", ...init });
  assert.ok(response.status === 401 || response.status === 403, `${path} returned ${response.status}`);
  assert.equal(response.headers.get("location"), null, `${path} redirected`);
  const cache = response.headers.get("cache-control") ?? "";
  assert.match(cache, /\bprivate\b/, `${path} cache ${cache}`);
  assert.match(cache, /\bno-store\b/, `${path} cache ${cache}`);
  assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/i, path);
  console.log(`${response.status} ${path}`);
}

await checkPrivateApi("/cms/api/notes");
await checkPrivateApi("/cms/api/notes/1");
await checkPrivateApi("/cms/api/journal");
await checkPrivateApi("/cms/api/journal/1");
await checkPrivateApi("/cms/api/journal", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: "{}",
});
await checkPrivateApi("/cms/api/graphql");
await checkPrivateApi("/cms/api/graphql-playground");
await checkPrivateApi("/cms/api/graphql", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: '{"query":"{ __typename }"}',
});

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
assert.equal(manifestBody.name, "Snicol", "/site.webmanifest name");
assert.equal(manifestBody.short_name, "Snicol", "/site.webmanifest short_name");
assert.equal(manifestBody.display, "standalone", "/site.webmanifest display");
assert.equal(manifestBody.start_url, "/", "/site.webmanifest start_url");
assert.equal(manifestBody.scope, "/", "/site.webmanifest scope");
assert.equal(manifestBody.theme_color, "#fbfaf7", "/site.webmanifest theme_color");
assert.equal(manifestBody.background_color, "#fbfaf7", "/site.webmanifest background_color");
assert.equal(Object.hasOwn(manifestBody, "theme_color_meta"), false);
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
const shortcutUrls = [
  "/shortcut-new-note-96.png",
  "/shortcut-new-note-192.png",
  "/shortcut-journal-96.png",
  "/shortcut-journal-192.png",
];
assert.deepEqual(
  manifestBody.shortcuts.map((shortcut) => shortcut.url),
  ["/cms/collections/notes/create", "/journal"],
);
for (const icon of manifestBody.shortcuts.flatMap((shortcut) => shortcut.icons)) {
  assert.equal(shortcutUrls.includes(icon.src), true, icon.src);
}
for (const src of shortcutUrls) await check(src, 200, null, /^image\/png\b/);
const serviceWorker = await fetch(new URL("/sw.js", base));
assert.equal(serviceWorker.status, 200, `/sw.js returned ${serviceWorker.status}`);
assert.match(serviceWorker.headers.get("content-type") ?? "", /javascript/, "/sw.js");
assert.match(await serviceWorker.text(), /snicol-clear-caches/);
console.log("200 /site.webmanifest");

function assertPageIconSet(html, page, id) {
  const iconTags = (html.match(/<link\b[^>]*>/g) ?? []).filter((tag) =>
    /\brel="(?:shortcut icon|icon|apple-touch-icon|manifest)"/.test(tag),
  );
  assert.equal(iconTags.length, id ? 3 : 4, `${page} icon links:\n${iconTags.join("\n")}`);
  assertThemeColor(html, page);
  if (!id) {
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
    return;
  }
  assert.deepEqual(
    iconTags.map((tag) => `${tag.match(/\brel="([^"]*)"/)?.[1]} ${tag.match(/\bhref="([^"]*)"/)?.[1]}`),
    [
      `icon /icons/${id}-favicon-32.png`,
      `apple-touch-icon /icons/${id}-apple-touch-180.png`,
      "manifest /site.webmanifest",
    ],
    `${page} icon link order`,
  );
  assertIconLink(html, page, { rel: "icon", href: `/icons/${id}-favicon-32.png`, attr: 'sizes="32x32"' });
  assertIconLink(html, page, {
    rel: "apple-touch-icon",
    href: `/icons/${id}-apple-touch-180.png`,
    attr: 'sizes="180x180"',
  });
  assertIconLink(html, page, { rel: "manifest", href: "/site.webmanifest" });
}

function assertThemeColor(html, page) {
  const tags = (html.match(/<meta\b[^>]*>/g) ?? []).filter((tag) => /\bname="theme-color"/.test(tag));
  const light = tags.find((tag) => tag.includes("(prefers-color-scheme: light)") && tag.includes('content="#fbfaf7"'));
  const dark = tags.find((tag) => tag.includes("(prefers-color-scheme: dark)") && tag.includes('content="#12151c"'));
  assert.ok(light, `${page} light theme-color:\n${tags.join("\n")}`);
  assert.ok(dark, `${page} dark theme-color:\n${tags.join("\n")}`);
}

const home = await (await fetch(new URL("/", base))).text();
const design = await (await fetch(new URL("/design", base))).text();
const portfolio = await (await fetch(new URL("/portfolio", base))).text();
const portfolioStudy = await (await fetch(new URL("/portfolio/automated-insights", base))).text();
const designMotion = await (await fetch(new URL("/design/motion", base))).text();
for (const [page, html, id] of [
  ["/", home, null],
  ["/portfolio", portfolio, "portfolio"],
  ["/portfolio/automated-insights", portfolioStudy, "portfolio"],
  ["/design", design, "design"],
  ["/design/motion", designMotion, "design"],
  ["/blog", blog, "blog"],
  ["/about", aboutHtml, "about"],
]) {
  assertPageIconSet(html, page, id);
}
console.log("Icon links use the S mark on / and the page mark on the other first-level routes");
assert.match(home, /href="\/portfolio"/);
assert.doesNotMatch(home, /href="\/work(?:\/|")/);
assert.doesNotMatch(portfolio, /href="\/work(?:\/|")/);
assert.doesNotMatch(design, /href="\/work(?:\/|")/);
assert.match(home, /href="\/about"/);
assert.match(home, /href="\/now"/);
assert.match(home, /href="\/uses"/);
assert.match(home, /href="https:\/\/kindoo\.snicol\.com"/);
assert.match(home, /href="https:\/\/family\.snicol\.com"/);
assert.match(home, /href="https:\/\/leiselrose\.com"/);
assert.match(home, /href="\/login"/);
assert.doesNotMatch(home, /href="\/admin"/);
assert.match(portfolio, /href="\/login"/);
assert.doesNotMatch(portfolio, /href="\/admin"/);
assert.match(design, /href="\/login"/);
assert.doesNotMatch(design, /href="\/admin"/);
assert.match(portfolio, /href="\/"/);
assert.match(portfolio, /href="\/portfolio\/automated-insights"/);
assert.doesNotMatch(portfolio, /seed-mark\.svg/);
for (const [html, prefix] of [[home, "/"], [design, "/design/"], [portfolio, "/portfolio/"], [blog, "/content-static/"]]) {
  const asset = html.match(/href="(\/(?:(?:design|portfolio|content-static)\/)?_next\/static\/[^"]+\.css)"/)?.[1];
  assert.ok(asset?.startsWith(prefix), `CSS asset must use ${prefix}`);
  await check(asset, 200, null, /text\/css/);
}
console.log("Cross-app anchors, project link, and next/image asset path verified");

const pageTitles = [
  ["/", "Spencer Nicol | snicol.com"],
  ["/blog", "Blog | snicol.com"],
  ["/til", "Today I Learned | snicol.com"],
  ["/about", "About | snicol.com"],
  ["/now", "Now | snicol.com"],
  ["/uses", "Uses | snicol.com"],
  ["/resume", "Resume | snicol.com"],
  ["/login", "Sign in | snicol.com"],
  ["/portfolio", "Portfolio | snicol.com"],
  ["/portfolio/automated-insights", "Automated Insights | snicol.com"],
  ["/portfolio/design-system", "Mayo Clinic Platform design system | snicol.com"],
  ["/portfolio/admin-console", "Admin Console | snicol.com"],
  ["/portfolio/clabsi", "Catching bloodstream infections sooner | snicol.com"],
  ["/portfolio/hcposh", "HCPosh | snicol.com"],
  ["/portfolio/snicol-com", "This site | snicol.com"],
  ["/portfolio/nicol-family-story", "The Nicol Family Story | snicol.com"],
  ["/portfolio/leisel-rose", "Leisel Rose | snicol.com"],
  ["/design", "Design | snicol.com"],
  ["/cli", "CLI | snicol.com"],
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

const pageDescriptions = new Map([
  ["/", "Spencer Nicol builds design systems and front-end platforms at Mayo Clinic Platform. He is a softball dad and ballet chauffeur in Salt Lake City."],
  ["/blog", "Posts by Spencer Nicol, who builds design systems and front-end platforms at Mayo Clinic Platform."],
  ["/til", "Short engineering notes, links, and things I just learned."],
  ["/portfolio", "Eight projects by Spencer Nicol at Mayo Clinic Platform, Health Catalyst, snicol.com, the Nicol family story, and Leisel Rose. Each page covers what the project is and what he did on it."],
  ["/design", "The design catalog for @snicol/ui. Tokens, type scale, motion, component states, and accessibility notes for the components behind snicol.com."],
  ["/cli", "snicol creates, updates, lists, and gets blog posts, notes, journal entries, the Now page, and Today I Learned notes on snicol.com."],
  ["/about", "Spencer Nicol is a software engineer in Salt Lake City with more than a decade in healthcare software. Contact details, education, and volunteering."],
  ["/now", "What Spencer Nicol is building now: snicol.com and its design system, @snicol/ui, plus Automated Insights, a research app at Mayo Clinic Platform."],
  ["/uses", "The software, stack, and workflow Spencer Nicol uses to build snicol.com."],
  ["/resume", "Spencer Nicol's resume. Principal Platform Engineer in Salt Lake City, with roles at Mayo Clinic Platform, b.well Connected Health, and Health Catalyst."],
  ["/portfolio/automated-insights", "A Mayo Clinic Platform research app that turns plain-language requests into patient cohorts. Spencer leads three engineers and owns the front-end design."],
  ["/portfolio/design-system", "A design system Spencer built from the ground up on React, Material UI, and Style Dictionary. Almost every Mayo Clinic Platform front end now uses it."],
  ["/portfolio/admin-console", "The Mayo Clinic Platform app for managing users, organizations, groups, applications, and access, with auth on NextAuth and access control on SpiceDB."],
  ["/portfolio/clabsi", "Health Catalyst work on central line infections. An algorithm cut manual chart reviews 90 to 95 percent, and a model helped cut infection rates 30 percent."],
  ["/portfolio/hcposh", "HCPosh is a PowerShell module Spencer created at Health Catalyst. It generates data documentation and diagrams and supports source control for data marts."],
  ["/portfolio/snicol-com", "How snicol.com is built. Home, Portfolio and Design are three small apps that share @snicol/ui for their colors, type, motion and top bar."],
  ["/portfolio/nicol-family-story", "Interactive 28-slide family history presentation featuring an animated Golden-Hour Twilight Oak family tree and video, plus a 6-view morphing genealogy explorer covering 140 verified ancestors across 14 generations."],
  ["/portfolio/leisel-rose", "A Gloss Noir nail art studio app and Lookbook for Leisel, with passwordless SMS and email login, client nail history, and a private studio tracker."],
  ["/design/motion", "Motion in @snicol/ui: a 450ms spring, lift, a 34ms press, and the useBoop hook. Under reduced motion, transforms turn off and color changes stay."],
  ["/design/registry-proof", "The packaged @snicol/ui Button next to a local copy made by the shadcn CLI. Check that both behave the same before changing registry output."],
  ["/design/catalog/button", "The @snicol/ui Button. Default, secondary, outline, ghost, link, and destructive variants share one sizing and focus contract, with accessibility notes."],
  ["/design/catalog/card", "The @snicol/ui Card has header, title, description, action, content, and footer parts that compose independently and render on the server."],
  ["/design/catalog/badge", "The @snicol/ui Badge, a status or category marker in four variants. Every badge pairs color with a text label, so color never carries meaning alone."],
  ["/design/catalog/separator", "The @snicol/ui Separator, a horizontal or vertical divider. It is decorative by default, so screen readers skip it unless it marks a real thematic break."],
  ["/design/catalog/tabs", "The @snicol/ui Tabs switch between panels that share one region of the page. Arrow keys move between tabs, and the Tab key leaves the tab list in one stop."],
  ["/design/catalog/toggle-group", "The @snicol/ui Toggle Group, a set of pressed toggles with roving focus. Arrow keys move focus without changing the selection. Space or Enter selects."],
  ["/design/catalog/tooltip", "The @snicol/ui Tooltip shows supplemental information on hover or keyboard focus. It opens on focus as it does on hover, so it is never mouse-only."],
]);

assert.deepEqual([...pageDescriptions.keys()].sort(), [...sitemapPaths].sort());

function socialImage(path) {
  if (path === "/portfolio" || path.startsWith("/portfolio/")) return "https://snicol.com/portfolio/og-portfolio.png";
  if (path === "/design" || path.startsWith("/design/")) return "https://snicol.com/design/og-design.png";
  return "https://snicol.com/og-home.png";
}

function canonicalUrl(path) {
  const url = new URL(path, "https://snicol.com");
  // Next resolves a root openGraph URL to the origin, without the trailing slash the sitemap loc keeps.
  return url.pathname === "/" ? url.origin : url.href;
}

const servedImages = new Set();

async function assertSocialImage(absoluteUrl) {
  assert.equal(absoluteUrl.startsWith("https://snicol.com/"), true, absoluteUrl);
  if (servedImages.has(absoluteUrl)) return;
  const pathname = new URL(absoluteUrl).pathname;
  const response = await fetch(new URL(pathname, base));
  assert.equal(response.status, 200, `${pathname} returned ${response.status}`);
  assert.match(response.headers.get("content-type") ?? "", /^image\/png\b/, pathname);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.equal(bytes[0], 0x89, `${pathname} PNG signature`);
  assert.equal(String.fromCharCode(bytes[1], bytes[2], bytes[3]), "PNG", pathname);
  servedImages.add(absoluteUrl);
  console.log(`200 ${pathname}`);
}

for (const [path, title] of pageTitles) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, 200, `${path} returned ${response.status}`);
  const html = await response.text();
  assertDocumentTitle(html, title, path);
  const description = pageDescriptions.get(path);
  if (description) {
    assert.equal(socialTitle(html, "description"), description, `${path} description`);
    assert.equal(socialTitle(html, "og:description"), description, `${path} og:description`);
    assert.equal(socialTitle(html, "twitter:description"), description, `${path} twitter:description`);
    const image = socialImage(path);
    assert.equal(socialTitle(html, "og:image"), image, `${path} og:image`);
    assert.equal(socialTitle(html, "twitter:image"), image, `${path} twitter:image`);
    assert.equal(socialTitle(html, "og:url"), canonicalUrl(path), `${path} og:url`);
    await assertSocialImage(image);
  }
  console.log(`title ${path}`);
}
