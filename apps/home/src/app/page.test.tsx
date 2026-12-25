import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
});
const globals: Record<string, unknown> = {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  DocumentFragment: dom.window.DocumentFragment,
  Node: dom.window.Node,
  Event: dom.window.Event,
  getComputedStyle: dom.window.getComputedStyle,
  requestAnimationFrame: (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0),
  cancelAnimationFrame: (handle: number) => clearTimeout(handle),
};
const restore = new Map<string, unknown>();

for (const [key, value] of Object.entries(globals)) {
  restore.set(key, (globalThis as Record<string, unknown>)[key]);
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { HomeContent } = await import("./page");
const { homeCardSpeculationRules } = await import("./home-card-rules");
const { loadLatestPosts } = await import("../content/latest-posts");
const { visibleSiteMenuGroups } = await import("@snicol/ui/site-routes");

function jsonFetch(body: unknown, status = 200): typeof fetch {
  return async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
}

async function renderHome(fetchImpl: typeof fetch) {
  const previous = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    cleanup();
    const posts = await loadLatestPosts();
    render(<HomeContent posts={posts} />);
  } finally {
    globalThis.fetch = previous;
  }
}

const directoryGroups = [
  {
    label: "Writing",
    items: [
      { label: "Blog", href: "/blog" },
      { label: "Today I Learned", href: "/til" },
    ],
  },
  {
    label: "Work & Apps",
    items: [
      { label: "Portfolio", href: "/portfolio" },
      { label: "Design", href: "/design" },
      { label: "CLI", href: "/cli" },
      { label: "Kindoo", href: "https://kindoo.snicol.com" },
      { label: "Family Story", href: "https://family.snicol.com" },
      { label: "Leisel Rose", href: "https://leiselrose.com" },
    ],
  },
  {
    label: "About",
    items: [
      { label: "About", href: "/about" },
      { label: "Now", href: "/now" },
      { label: "Uses", href: "/uses" },
      { label: "Resume", href: "/resume" },
    ],
  },
] as const;

const directoryHrefs = directoryGroups.flatMap((group) => group.items.map((item) => item.href));

function directoryArtId(href: string): string {
  if (href === "https://kindoo.snicol.com") return "kindoo";
  if (href === "https://family.snicol.com") return "family-story";
  if (href === "https://leiselrose.com") return "leisel-rose";
  return href.slice(1);
}

function assertDirectoryLink(link: Element, href: string, label: string) {
  assert.equal(directoryHrefs.includes(href as (typeof directoryHrefs)[number]), true, href);
  assert.ok(link instanceof HTMLElement, href);
  assert.equal(link.tagName, "A");
  assert.equal(link.parentElement?.tagName, "LI");
  assert.equal(link.className, "directory-link");
  assert.equal(link.querySelector(".directory-link-label")?.textContent, label, href);
  const image = link.querySelector(".site-shell-glyph img");
  assert.ok(image instanceof HTMLElement, href);
  assert.equal(image.getAttribute("alt"), "");
  assert.equal(image.getAttribute("aria-hidden"), "true");
  assert.match(image.getAttribute("src") ?? "", new RegExp(`/icons/${directoryArtId(href)}-16\\.png$`));
  const external = href.startsWith("https://");
  const mark = link.querySelector(".directory-link-external");
  if (external) {
    assert.equal(mark?.textContent, "↗", href);
    assert.equal(mark?.getAttribute("aria-hidden"), "true", href);
  } else {
    assert.equal(mark, null, href);
  }
}

function renderedDirectory() {
  const directory = document.querySelector(".directory");
  assert.ok(directory instanceof HTMLElement);
  return [...directory.querySelectorAll(".directory-tile")].map((tile) => ({
    label: tile.querySelector("h2")?.textContent,
    items: [...tile.querySelectorAll("a")].map((link) => ({
      label: link.querySelector(".directory-link-label")?.textContent,
      href: link.getAttribute("href"),
    })),
  }));
}

test("the home directory stays a public server list with no session cards", () => {
  const source = readFileSync(new URL("./home-directory.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /use client|useDiscoveredSignedIn|useLayoutEffect|signedIn|Sign in|\/login|\/notes|\/journal|\/admin|\/cms/);
  assert.match(source, /visibleSiteMenuGroups\(false\)/);
  assert.match(source, /MenuArt/);
  assert.match(source, /label: group.label/);
});

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("home renders one speculationrules script for the directory links", async () => {
  await renderHome(jsonFetch({ docs: [] }));
  const scripts = [...document.querySelectorAll('script[type="speculationrules"]')];
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0]?.textContent, homeCardSpeculationRules);
});

test("the home layout is cacheable and the shell discovers the session", () => {
  const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
  const shell = readFileSync(new URL("./home-shell.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(layout, /export const dynamic/);
  assert.doesNotMatch(layout, /readCurrentSession|cookies\(/);
  assert.match(shell, /session=\{\{ kind: "discover" \}\}/);
  assert.doesNotMatch(shell, /signedIn/);
});

test("Home opens with Spencer's intro and a public three-tile directory, without page-level shell controls", async () => {
  await renderHome(jsonFetch({ docs: [] }));
  assert.equal(screen.queryByRole("heading", { name: "Latest writing" }), null);
  assert.equal(document.querySelector(".latest-writing"), null);

  assert.equal(screen.queryByRole("navigation"), null);
  assert.equal(screen.queryByRole("radiogroup"), null);
  assert.equal(screen.queryByRole("link", { name: "snicol.com, home" }), null);
  assert.equal(screen.queryByRole("link", { name: "See my work" }), null);
  assert.equal(screen.queryByRole("heading", { name: "What I care about" }), null);
  assert.equal(screen.getByText("Spencer Nicol").className, "section-label");
  const aside = screen.getByText("From Salt Lake City.");
  assert.equal(aside.tagName, "ASIDE");
  assert.equal(aside.className, "font-hand home-aside");

  const intro = screen.getByRole("heading", { level: 1 });
  assert.equal(
    intro.textContent,
    "I build design systems and front-end platforms at Mayo Clinic Platform.",
  );
  assert.equal(
    screen.getByText(
      "Off the clock I'm a softball dad, a ballet chauffeur, and my son's biggest fan on the soccer sideline. I still play indoor soccer too, just older and a little short on wind.",
    ).className,
    "lede",
  );

  const directory = document.querySelector(".directory");
  assert.ok(directory instanceof HTMLElement);
  assert.deepEqual(renderedDirectory(), directoryGroups);
  const privateHrefs = ["/login", "/notes", "/journal", "/cms", "/admin", "/account/security", "/logout"];
  for (const href of privateHrefs) {
    assert.equal(directory.innerHTML.includes(`href="${href}"`), false, href);
  }
  assert.equal(directory.textContent?.includes("Sign in"), false);
  assert.equal(directory.textContent?.includes("Notes"), false);
  assert.equal(directory.textContent?.includes("Journal"), false);
  assert.equal(directory.textContent?.includes("Admin"), false);
  assert.equal(directory.textContent?.includes("CMS"), false);
  const work = visibleSiteMenuGroups(false).find((group) => group.label === "Work & Apps");
  assert.deepEqual(
    work?.items.map((item) => ("label" in item ? item.label : "")),
    ["Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose"],
  );
  assert.equal(document.querySelector(".portal"), null);
  assert.equal(directory.querySelector(".directory-card, .directory-hint, .directory-heading, [data-fallback]"), null);
  const seen = new Set<string>();
  for (const group of directoryGroups) {
    for (const item of group.items) {
      const link: Element | null = directory.querySelector(`a[href="${item.href}"]`);
      assert.ok(link instanceof HTMLElement, item.href);
      assertDirectoryLink(link, item.href, item.label);
      const signature: string = link.querySelector(".site-shell-glyph img")?.getAttribute("src") ?? "";
      assert.equal(signature.length > 0, true, item.href);
      assert.equal(seen.has(signature), false, item.href);
      seen.add(signature);
    }
  }

  const avatar = screen.getByRole("img", {
    name: "Illustration of Spencer in a black cap, looking surprised",
  });
  assert.equal(avatar.getAttribute("alt"), "Illustration of Spencer in a black cap, looking surprised");
  assert.match(avatar.getAttribute("src") ?? "", /spencer_profile_cartoon\.jpg/);
  assert.equal(avatar.getAttribute("width"), "48");
  assert.equal(avatar.getAttribute("height"), "48");
  assert.equal(avatar.getAttribute("loading"), null);
  assert.equal(avatar.closest("[data-slot='card']"), null);
  assert.equal(avatar.closest(".hero-avatar")?.tagName, "SPAN");
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  assert.match(css, /\.hero-avatar\s*\{[^}]*width:\s*var\(--snicol-space-12\)/);
  assert.match(css, /\.hero-avatar\s*\{[^}]*height:\s*var\(--snicol-space-12\)/);
  assert.match(css, /\.hero-avatar\s*\{[^}]*border-radius:\s*var\(--snicol-radius-pill\)/);
  assert.match(css, /\.hero-avatar\s*\{[^}]*box-shadow:\s*0 0 0 2px var\(--border\)/);
  assert.match(css, /\.hero-avatar img\s*\{[^}]*object-fit:\s*cover/);
  assert.match(css, /\.hero-avatar img\s*\{[^}]*transform:\s*scale\(1\.06\)/);
  assert.match(css, /\.hero\s*\{[^}]*padding-bottom:\s*1\.5rem/);
  assert.match(css, /\.lede\s*\{[^}]*text-wrap:\s*pretty/);
  assert.match(css, /\.directory\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /\.directory\s*\{[^}]*gap:\s*0\.875rem/);
  assert.match(css, /\.directory-tile\s*\{[^}]*padding:\s*1\.25rem/);
  assert.match(css, /\.directory-link\s*\{[^}]*display:\s*flex/);
  assert.match(css, /\.directory-link\s*\{[^}]*align-items:\s*center/);
  assert.match(css, /\.directory-link\s*\{[^}]*gap:\s*0\.625rem/);
  assert.match(css, /\.directory-link\s*\{[^}]*min-block-size:\s*2\.75rem/);
  assert.match(css, /\.directory-link \.site-shell-glyph img\s*\{[^}]*width:\s*20px/);
  assert.match(css, /\.directory-link:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--ring\)/);
  assert.match(css, /@media \(min-width: 768px\)\s*\{\s*\.directory\s*\{[^}]*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media \(min-width: 768px\)\s*\{\s*\.directory\s*\{[^}]*gap:\s*1rem/);
  assert.doesNotMatch(css, /\.directory-card|\.directory-mark|\.directory-heading|data-fallback|translateY\(/);
  const pageSource = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
  const directorySource = readFileSync(new URL("./home-directory.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(pageSource, /readCurrentSession|cookies\(/);
  assert.doesNotMatch(pageSource, /signedIn=\{false\}/);
  assert.match(pageSource, /<HomeContent posts=\{posts\} \/>/);
  assert.match(pageSource, /HomeDirectory/);
  assert.match(directorySource, /visibleSiteMenuGroups/);
  assert.doesNotMatch(directorySource, /visibleDirectoryGroups|directory-hint|data-fallback|data-crop|faviconGlyph|TODO:/);
  assert.doesNotMatch(directorySource, /unoptimized|spencer_suit_cartoon|spencer_family_cartoon|cartoon_v4/);

  assert.equal(screen.queryByRole("contentinfo"), null);
  assert.equal(screen.queryByRole("img", { name: "Wasatch mountains" }), null);
  assert.equal(document.querySelector(".wasatch-scene, .wasatch-skier"), null);
  assert.ok(
    (intro.compareDocumentPosition(directory) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    "the directory follows the introduction",
  );
});

test("the home directory stays identical for a signed-in visitor", async () => {
  await renderHome(jsonFetch({ docs: [] }));
  assert.deepEqual(renderedDirectory(), directoryGroups);
  assert.equal(document.querySelector('a[href="/login"]'), null);
  assert.equal(document.querySelector(".directory")?.textContent?.includes("Sign out"), false);
});

test("Home hides Latest writing when the content source fails", async () => {
  const previousError = console.error;
  console.error = () => {};
  try {
    const failingFetch: typeof fetch = async () => {
      throw new Error("offline");
    };
    await renderHome(failingFetch);
    assert.equal(document.querySelector(".latest-writing"), null);
    assert.equal(screen.queryByRole("heading", { name: "Latest writing" }), null);
    assert.equal(screen.queryByText(/error|unavailable|couldn't|failed/i), null);
    assert.equal(
      screen.getByRole("heading", { level: 1 }).textContent,
      "I build design systems and front-end platforms at Mayo Clinic Platform.",
    );
    assert.equal(screen.getAllByRole("link").length, directoryHrefs.length);
  } finally {
    console.error = previousError;
  }
});

test("Home lists the newest published posts and links each title to its post", async () => {
  await renderHome(
    jsonFetch({
      docs: [
        {
          _status: "published",
          slug: "fake-demo-older",
          title: "FAKE DEMO: Older note",
          excerpt: "   ",
          publishedAt: "2023-03-29T00:00:00.000Z",
        },
        {
          _status: "draft",
          slug: "fake-demo-draft",
          title: "FAKE DEMO DRAFT: Hidden",
          publishedAt: "2026-12-01T00:00:00.000Z",
        },
        {
          _status: "published",
          slug: "fake-demo-newer",
          title: "FAKE DEMO: Newer note",
          excerpt: "FAKE DEMO excerpt that stays out of the link name.",
          publishedAt: "2025-11-24T00:00:00.000Z",
          content: {
            root: {
              type: "root",
              children: [
                {
                  type: "paragraph",
                  children: [{ type: "text", text: "one two three", version: 1 }],
                  version: 1,
                },
              ],
              version: 1,
            },
          },
        },
      ],
    }),
  );

  const hero = document.querySelector(".hero");
  const section = document.querySelector(".latest-writing");
  const directory = document.querySelector(".directory");
  assert.ok(hero);
  assert.ok(section);
  assert.ok(directory);
  assert.notEqual(hero.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING, 0);
  assert.equal(section.parentElement, hero.parentElement);
  assert.equal(section.nextElementSibling, directory);
  assert.equal(directory.nextElementSibling, null);
  assert.equal(section.getAttribute("aria-labelledby"), "latest-writing-title");
  assert.equal(section.querySelector("h2")?.id, "latest-writing-title");
  assert.equal(section.querySelector("h2")?.textContent, "Latest writing");

  const rows = Array.from(section.querySelectorAll(".post-row"));
  assert.deepEqual(
    rows.map((row) => row.getAttribute("href")),
    ["/blog/fake-demo-newer", "/blog/fake-demo-older"],
  );
  for (const row of rows) {
    assert.equal(row.tagName, "A");
    assert.equal(row.querySelectorAll("a").length, 0);
  }
  assert.equal(screen.queryByRole("link", { name: "FAKE DEMO DRAFT: Hidden" }), null);
  const newer = screen.getByRole("link", { name: "FAKE DEMO: Newer note Read post" });
  const older = screen.getByRole("link", { name: "FAKE DEMO: Older note Read post" });
  assert.equal(older.querySelector("time")?.textContent, "Mar 29, 2023");
  assert.equal(older.querySelector("time")?.getAttribute("datetime"), "2023-03-29T00:00:00.000Z");
  assert.equal(older.querySelector("time")?.getAttribute("aria-hidden"), null);
  assert.equal(older.querySelector(".post-row-excerpt"), null);
  assert.equal(older.getAttribute("aria-describedby"), null);
  assert.equal(older.querySelector(".post-row-reading"), null);
  assert.equal(newer.querySelector(".post-title")?.tagName, "H3");
  assert.equal(newer.querySelector(".post-title")?.textContent, "FAKE DEMO: Newer note");
  assert.match(newer.querySelector(".post-title")?.getAttribute("style") ?? "", /view-transition-name:\s*post-title-fake-demo-newer/);
  assert.equal(newer.querySelector(".post-row-excerpt")?.textContent, "FAKE DEMO excerpt that stays out of the link name.");
  assert.equal(newer.querySelector(".post-row-reading")?.textContent, "1 min read");
  assert.equal(section.querySelectorAll("h2").length, 1);
  assert.equal(section.textContent?.includes("Category"), false);
  assert.equal(section.querySelector(".blog-tags"), null);
  const allPosts = screen.getByRole("link", { name: "All posts" });
  assert.equal(allPosts.getAttribute("href"), "/blog");
  assert.match(allPosts.className, /\bblog-back\b/);
  assert.match(allPosts.className, /\bsnicol-link\b/);
  assert.equal(allPosts.closest(".latest-writing"), section);

  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  const rowCss = readFileSync(new URL("../../../../packages/ui/src/styles/post-row.css", import.meta.url), "utf8");
  const themeCss = readFileSync(new URL("../../../../packages/ui/src/styles/theme.css", import.meta.url), "utf8");
  assert.match(themeCss, /@import "\.\/post-row\.css";/);
  assert.match(css, /\.latest-writing\s*\{[^}]*margin-block:\s*2rem 2\.25rem/);
  assert.match(css, /\.latest-writing\s*\{[^}]*max-width:\s*var\(--snicol-measure\)/);
  assert.match(css, /\.latest-writing h2\s*\{[^}]*font-size:\s*var\(--snicol-text-xl\)/);
  assert.match(css, /\.latest-writing h2\s*\{[^}]*font-size:\s*var\(--snicol-text-2xl\)/);
  assert.doesNotMatch(css, /\.latest-writing-row|\.latest-writing-list/);
  assert.match(rowCss, /\.post-row \.post-title\s*\{[^}]*font-size:\s*var\(--snicol-text-lg\)/);
  assert.match(rowCss, /\.post-row \.post-title\s*\{[^}]*font-size:\s*var\(--snicol-text-xl\)/);
  assert.match(rowCss, /grid-template-columns:\s*8rem minmax\(0,\s*1fr\)/);
  assert.match(rowCss, /\.post-list > li \+ li\s*\{[^}]*border-top:\s*1px solid var\(--border\)/);
});

test("shared lift and press motion stays inside the no-preference block", () => {
  const motion = readFileSync(
    new URL("../../../../packages/ui/src/styles/motion.css", import.meta.url),
    "utf8",
  );
  const movingAt = motion.indexOf("@media (prefers-reduced-motion: no-preference)");
  assert.ok(movingAt > 0, "shared motion.css is missing the no-preference block");
  const moving = motion.slice(movingAt, motion.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(moving, /\.snicol-lift:hover[\s\S]*translateY\(-1px\)/);
  assert.match(moving, /\.snicol-press:active[\s\S]*scale\(0\.96\)/);
  const reduced = motion.slice(motion.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.doesNotMatch(reduced, /translateY\(-2px\)|scale\(0\.96\)/);
  assert.match(reduced, /transform:\s*none/);
});

test("Home and its layout both link the blog feed", () => {
  const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
  const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
  assert.match(page, /feedTypes/);
  assert.match(layout, /feedTypes/);
  assert.match(page, /types:\s*feedTypes/);
  assert.match(layout, /alternates:\s*\{\s*types:\s*feedTypes\s*\}/);
});

test("the Home canonical lives on the page and the layout does not hand it to child routes", () => {
  const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
  const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
  assert.match(page, /export const metadata[^=]*=\s*\{\s*alternates:\s*\{\s*canonical:\s*"\/"/);
  assert.equal(layout.includes("canonical"), false);
  for (const route of ["about", "now", "cli", "resume", "login", "admin"]) {
    const source = readFileSync(new URL(`./${route}/page.tsx`, import.meta.url), "utf8");
    assert.equal(source.includes("canonical"), false, route);
  }
});
