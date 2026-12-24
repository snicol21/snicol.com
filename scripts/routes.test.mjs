import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { contentAssetPrefix, firstLevelRoutes, owner, pageHeaderRoutes, rewrites } from "./routes.mjs";

const portfolioSlugs = [
  "automated-insights",
  "design-system",
  "admin-console",
  "clabsi",
  "hcposh",
  "snicol-com",
];

test("the page header list is the first-level routes plus the CMS collection lists", () => {
  assert.deepEqual(
    firstLevelRoutes.map((route) => route.path),
    ["/", "/portfolio", "/resume", "/now", "/uses", "/about", "/blog", "/til", "/design", "/cli", "/notes", "/journal", "/cms", "/login", "/admin"],
  );
  assert.deepEqual(
    pageHeaderRoutes.map((route) => route.path),
    [
      ...firstLevelRoutes.map((route) => route.path),
      "/cms/collections/posts",
      "/cms/collections/media",
      "/cms/collections/users",
      "/cms/collections/notes",
      "/cms/collections/journal",
      "/cms/collections/til",
      "/account/security",
    ],
  );
  assert.equal(pageHeaderRoutes.some((route) => route.path === "/work"), false);
});

test("design and portfolio own their base paths and descendants; home owns everything else", () => {
  assert.equal(owner("/").name, "home");
  assert.equal(owner("/design").name, "design");
  assert.equal(owner("/design/catalog/button").name, "design");
  assert.equal(owner("/design/registry-proof").name, "design");
  assert.equal(owner("/design-not-a-route").name, "home");
  assert.equal(owner("/portfolio").name, "portfolio");
  assert.equal(owner("/portfolio/projects/example").name, "portfolio");
  assert.equal(owner("/portfolio/seed-mark.svg").name, "portfolio");
  assert.equal(owner("/portfolio-not-a-route").name, "home");
  assert.equal(owner("/missing").name, "home");
  assert.equal(owner("/robots.txt").name, "home");
  assert.equal(owner("/sitemap.xml").name, "home");
  assert.equal(owner("/favicon.ico").name, "home");
  assert.equal(owner("/favicon.svg").name, "home");
  assert.equal(owner("/favicon-32.png").name, "home");
  assert.equal(owner("/apple-touch-icon.png").name, "home");
  assert.equal(owner("/icon-192.png").name, "home");
  assert.equal(owner("/icon-512.png").name, "home");
  assert.equal(owner("/icon-maskable-192.png").name, "home");
  assert.equal(owner("/icon-maskable-512.png").name, "home");
  assert.equal(owner("/site.webmanifest").name, "home");
  assert.equal(owner("/sw.js").name, "home");
  assert.equal(owner("/offline.html").name, "home");
  assert.equal(owner("/shortcut-new-note-96.png").name, "home");
  assert.equal(owner("/shortcut-journal-192.png").name, "home");
  assert.equal(owner("/icons/notes-32.png").name, "home");
  assert.equal(owner("/icons").name, "home");
  assert.equal(owner("/icons/blog.svg").name, "home");
  assert.equal(owner("/icons/blog-32.png").name, "home");
  assert.equal(owner("/icons/blog-apple-touch.png").name, "home");
  assert.equal(owner("/icons/portfolio.svg").name, "home");
  assert.equal(owner("/about").name, "home");
  assert.equal(owner("/uses").name, "home");
  assert.equal(owner("/cli").name, "home");
  assert.equal(owner("/resume").name, "home");
  assert.equal(owner("/resume.pdf").name, "home");
  assert.equal(owner("/work").name, "home");
  assert.equal(owner("/work/").name, "home");
  assert.equal(owner("/work/projects/example").name, "home");
  assert.equal(owner("/workspace").name, "home");
  for (const slug of portfolioSlugs) {
    assert.equal(owner(`/portfolio/${slug}`).name, "portfolio");
    assert.equal(owner(`/work/${slug}`).name, "home");
  }
  assert.equal(owner("/login").name, "home");
  assert.equal(owner("/logout").name, "home");
  assert.equal(owner("/admin").name, "home");
  assert.equal(owner("/admin/notes").name, "home");
  assert.equal(owner("/account/security").name, "home");
  assert.equal(owner("/api/auth/passkey/login/options").name, "home");
  assert.equal(owner("/api").name, "home");
  assert.equal(owner("/api/session").name, "home");
  assert.equal(owner("/api/revalidate").name, "home");
  assert.equal(owner("/blog").name, "content");
  assert.equal(owner("/blog/fake-demo-quick-brown-fox").name, "content");
  assert.equal(owner("/blog/rss.xml").name, "content");
  assert.equal(owner("/blog/sitemap.xml").name, "content");
  assert.equal(owner("/til").name, "content");
  assert.equal(owner("/til/example").name, "content");
  assert.equal(owner("/notes").name, "content");
  assert.equal(owner("/journal").name, "content");
  assert.equal(owner("/cms").name, "content");
  assert.equal(owner("/cms/api/posts").name, "content");
  assert.equal(owner("/content-static/_next/static/chunk.js").name, "content");
  assert.equal(owner("/blogger").name, "home");
  assert.equal(owner("/notes-app").name, "home");
  assert.equal(owner("/cms-admin").name, "home");
  assert.equal(owner("/content").name, "home");
});

test("Vercel forwards exact and nested paths to each app without stripping basePath", () => {
  assert.deepEqual(rewrites({
    DESIGN_ORIGIN: "https://design.example.org",
    PORTFOLIO_ORIGIN: "https://portfolio.example.org",
    CONTENT_ORIGIN: "https://content.example.org",
    HOME_ORIGIN: "https://home.example.org",
  }), [
    { source: "/design", destination: "https://design.example.org/design" },
    { source: "/design/:path*", destination: "https://design.example.org/design/:path*" },
    { source: "/portfolio", destination: "https://portfolio.example.org/portfolio" },
    { source: "/portfolio/:path*", destination: "https://portfolio.example.org/portfolio/:path*" },
    { source: "/blog", destination: "https://content.example.org/blog" },
    { source: "/blog/:path*", destination: "https://content.example.org/blog/:path*" },
    { source: "/til", destination: "https://content.example.org/til" },
    { source: "/til/:path*", destination: "https://content.example.org/til/:path*" },
    { source: "/notes", destination: "https://content.example.org/notes" },
    { source: "/notes/:path*", destination: "https://content.example.org/notes/:path*" },
    { source: "/journal", destination: "https://content.example.org/journal" },
    { source: "/journal/:path*", destination: "https://content.example.org/journal/:path*" },
    { source: "/cms", destination: "https://content.example.org/cms" },
    { source: "/cms/:path*", destination: "https://content.example.org/cms/:path*" },
    { source: "/content-static", destination: "https://content.example.org/content-static" },
    { source: "/content-static/:path*", destination: "https://content.example.org/content-static/:path*" },
    { source: "/icons", destination: "https://home.example.org/icons" },
    { source: "/icons/:path*", destination: "https://home.example.org/icons/:path*" },
    { source: "/", destination: "https://home.example.org/" },
    { source: "/:path*", destination: "https://home.example.org/:path*" },
  ]);
});

test("committed proxy config is the generated production rewrites and has no redirects", async () => {
  const committed = JSON.parse(await readFile(new URL("../apps/proxy/vercel.json", import.meta.url), "utf8"));
  assert.equal(Object.hasOwn(committed, "redirects"), false);
  const sources = committed.rewrites.map((rule) => rule.source);
  assert.equal(sources.includes("/work"), false);
  assert.equal(sources.includes("/work/:path*"), false);
  assert.deepEqual(committed, {
    $schema: "https://openapi.vercel.sh/vercel.json",
    ignoreCommand: 'node "$(git rev-parse --show-toplevel)/scripts/vercel-ignore.mjs" apps/proxy',
    relatedProjects: ["prj_kEUfC6QmCE7cnT8AkkyVJJvPxzZG", "prj_LWv9ATP5526gdAKCM2mLQ2TNKuSI"],
    proxy: { entrypoint: "preview-routing.ts" },
    rewrites: rewrites({
      DESIGN_ORIGIN: "https://snicol-com-design.vercel.app",
      PORTFOLIO_ORIGIN: "https://snicol-com-portfolio.vercel.app",
      CONTENT_ORIGIN: "https://snicol-com-content.vercel.app",
      HOME_ORIGIN: "https://snicol-com-home.vercel.app",
    }),
  });
});

test("the content asset prefix is the one Next serves", async () => {
  const config = await readFile(new URL("../apps/content/next.config.ts", import.meta.url), "utf8");
  assert.equal(contentAssetPrefix, "/content-static");
  assert.match(config, /assetPrefix:\s*"\/content-static"/);
});

test("generation rejects missing or path-bearing origins", () => {
  assert.throws(
    () => rewrites({ PORTFOLIO_ORIGIN: "https://portfolio.example.org", HOME_ORIGIN: "https://home.example.org" }),
    /DESIGN_ORIGIN is required/,
  );
  assert.throws(
    () =>
      rewrites({
        DESIGN_ORIGIN: "https://design.example.org",
        PORTFOLIO_ORIGIN: "https://portfolio.example.org/path",
        HOME_ORIGIN: "https://home.example.org",
      }),
    /PORTFOLIO_ORIGIN must be/,
  );
});
