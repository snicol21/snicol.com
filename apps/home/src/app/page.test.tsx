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
const { directoryListing, menuItemHref, visibleSiteMenuGroups } = await import("@snicol/ui/site-routes");

function jsonFetch(body: unknown, status = 200): typeof fetch {
  return async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
}

async function renderHome(fetchImpl: typeof fetch, signedIn = false) {
  const previous = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    cleanup();
    const posts = await loadLatestPosts();
    render(<HomeContent posts={posts} signedIn={signedIn} />);
  } finally {
    globalThis.fetch = previous;
  }
}

const directoryHrefs = [
  "/blog",
  "/til",
  "/notes",
  "/journal",
  "/design",
  "/portfolio",
  "/cli",
  "https://kindoo.snicol.com",
  "https://family.snicol.com",
  "/about",
  "/now",
  "/uses",
  "/resume",
  "/login",
  "/admin",
  "/cms",
] as const;

function directoryArtId(href: string): string {
  if (href === "https://kindoo.snicol.com") return "kindoo";
  if (href === "https://family.snicol.com") return "family-story";
  return href.slice(1);
}

function listingForHref(href: string) {
  const item = [...visibleSiteMenuGroups(false), ...visibleSiteMenuGroups(true)]
    .flatMap((group) => group.items)
    .find((entry) => entry.kind !== "sign-out" && menuItemHref(entry) === href);
  assert.ok(item && item.kind !== "sign-out", href);
  return directoryListing(item);
}

function assertDirectoryCard(link: Element, href: string) {
  assert.equal(directoryHrefs.includes(href as (typeof directoryHrefs)[number]), true, href);
  assert.ok(link instanceof HTMLElement, href);
  assert.equal(link.tagName, "A");
  assert.equal(link.parentElement?.tagName, "LI");
  assert.match(link.className, /snicol-lift/);
  assert.match(link.className, /snicol-press/);
  assert.match(link.className, /snicol-card-lift/);
  assert.equal(link.getAttribute("data-variant"), null);
  const frame = link.querySelector(".directory-card-frame");
  assert.ok(frame instanceof HTMLElement, href);
  assert.match(frame.className, /rounded-xl/);
  assert.match(frame.className, /border-border/);
  assert.match(frame.className, /shadow-sm/);
  const title = link.querySelector("[data-slot='card-title']");
  assert.ok(title instanceof HTMLElement, href);
  assert.match(title.className, /font-semibold/);
  assert.match(title.className, /leading-none/);
  assert.equal(link.getAttribute("aria-labelledby"), title.id);
  const kicker = link.querySelector(".directory-card-kicker");
  assert.ok(kicker instanceof HTMLElement, href);
  const listing = listingForHref(href);
  assert.equal(title.textContent, listing.subtitle, href);
  assert.equal(kicker.textContent, listing.label, href);
  const description = link.querySelector(".directory-card-description");
  assert.ok(description instanceof HTMLElement, href);
  assert.equal(description.textContent, listing.description, href);
  assert.equal(link.getAttribute("aria-describedby"), description.id, href);
  const mark = link.querySelector(".directory-card-mark");
  assert.ok(mark instanceof HTMLElement, href);
  assert.match(mark.className, /snicol-boop/);
  assert.equal(mark.getAttribute("data-booped"), "false");
  const image = mark.querySelector("img");
  assert.ok(image instanceof HTMLElement, href);
  assert.equal(image.getAttribute("alt"), "");
  assert.equal(image.getAttribute("aria-hidden"), "true");
  assert.equal(image.getAttribute("width"), "160");
  assert.equal(image.getAttribute("height"), "160");
  assert.match(image.getAttribute("src") ?? "", new RegExp(`/icons/${directoryArtId(href)}-160\\.png$`));
  assert.equal(link.querySelector("svg, .directory-mark, [data-fallback]"), null, href);
}
const inventedDirectoryCopy = [
  "Work, education, volunteering, and how to reach me.",
  "A short list of what has my attention right now.",
  "Principal Platform Engineer, Salt Lake City, Utah",
  "Six pieces, shaped around people, not process.",
  "Tokens, type scale, motion, and component states for @snicol/ui.",
  "Private notes, with pins and tags.",
  "Private journal, grouped by date.",
];

function menuPageGroups(signedIn: boolean, omitted: readonly string[]) {
  return visibleSiteMenuGroups(signedIn)
    .map((group) => ({
      label: group.label,
      items: group.items.flatMap((item) => {
        if (item.kind === "sign-out" || omitted.includes(item.label)) return [];
        return [{ label: item.label, href: menuItemHref(item) }];
      }),
    }))
    .filter((group) => group.items.length > 0);
}

function expectedCards(signedIn: boolean) {
  return visibleSiteMenuGroups(signedIn).flatMap((group) =>
    group.items.flatMap((item) => {
      if (item.kind === "sign-out" || (item.kind === "section" && item.id === "home")) return [];
      const href = menuItemHref(item);
      if (!directoryHrefs.includes(href as (typeof directoryHrefs)[number])) return [];
      const listing = directoryListing(item);
      return [{ label: listing.subtitle, href, section: listing.label }];
    }),
  );
}

function renderedCards() {
  const directory = document.querySelector(".directory");
  assert.ok(directory instanceof HTMLElement);
  assert.equal(directory.tagName, "UL");
  assert.equal(directory.querySelector(".directory-heading, [role='group']"), null);
  return [...directory.querySelectorAll(":scope > li > a")].map((link) => ({
    label: link.querySelector("[data-slot='card-title']")?.textContent,
    href: link.getAttribute("href"),
    section: link.querySelector(".directory-card-kicker")?.textContent,
    name: link.getAttribute("aria-labelledby")
      ? document.getElementById(link.getAttribute("aria-labelledby") ?? "")?.textContent
      : null,
  }));
}

test("the home card boops from a mouse pointer and from keyboard focus", () => {
  const source = readFileSync(new URL("./home-directory.tsx", import.meta.url), "utf8");
  assert.match(source, /if \(event\.pointerType === "mouse"\) boop\.trigger\(\)/);
  assert.match(source, /if \(event\.currentTarget\.matches\(":focus-visible"\)\) boop\.trigger\(\)/);
  assert.doesNotMatch(source, /onMouseEnter|pointerType === "touch"/);
  assert.match(source, /data-booped=\{boop\.dataBooped\}/);
  assert.doesNotMatch(source, /CardTitle|from "@snicol\/ui\/components\/ui\/card"/);
});

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("home renders one speculationrules script for the directory cards", async () => {
  await renderHome(jsonFetch({ docs: [] }));
  const scripts = [...document.querySelectorAll('script[type="speculationrules"]')];
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0]?.textContent, homeCardSpeculationRules);
  await renderHome(jsonFetch({ docs: [] }), true);
  const signedInScripts = [...document.querySelectorAll('script[type="speculationrules"]')];
  assert.equal(signedInScripts.length, 1);
  assert.equal(signedInScripts[0]?.textContent, homeCardSpeculationRules);
});

test("the home layout is cacheable and the shell discovers the session", () => {
  const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
  const shell = readFileSync(new URL("./home-shell.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(layout, /export const dynamic/);
  assert.doesNotMatch(layout, /readCurrentSession|cookies\(/);
  assert.match(shell, /session=\{\{ kind: "discover" \}\}/);
  assert.doesNotMatch(shell, /signedIn/);
});

test("Home opens with Spencer's intro and a menu directory, without page-level shell controls", async () => {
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
  const rendered = renderedCards();
  const expected = expectedCards(false);
  assert.deepEqual(rendered.map(({ label, href, section }) => ({ label, href, section })), expected);
  assert.deepEqual(
    expected.map(({ label, href }) => ({ label, href })),
    menuPageGroups(false, ["Home", "Sign out"]).flatMap((group) => group.items),
  );
  const privateHrefs = ["/notes", "/journal", "/cms", "/admin", "/account/security", "/logout"];
  for (const href of privateHrefs) {
    assert.equal(directory.innerHTML.includes(`href="${href}"`), false, href);
  }
  assert.equal(directory.textContent?.includes("Account"), true);
  assert.equal(rendered.some((card) => card.label === "CMS" || card.label === "Admin"), false);
  assert.equal(
    directory.querySelector('a[href="/login"] .directory-card-description')?.textContent,
    "Sign in to see notes, journal, and the CMS.",
  );
  assert.equal(
    directory.querySelector('a[href="/cli"] .directory-card-description')?.textContent,
    "My terminal command for posts, notes, and journal.",
  );
  const work = visibleSiteMenuGroups(false).find((group) => group.label === "Work");
  assert.deepEqual(
    work?.items.map((item) => ("label" in item ? item.label : "")),
    ["Portfolio", "Design", "CLI", "Kindoo", "Family Story"],
  );
  assert.equal(document.querySelector(".portal"), null);
  assert.equal(directory.querySelector(".directory-hint, .directory-heading, [data-fallback]"), null);
  for (const copy of inventedDirectoryCopy) {
    assert.equal(directory.textContent?.includes(copy), false, copy);
  }
  assert.equal(directory.innerHTML.includes("cartoon_v4"), false);
  const seen = new Set<string>();
  for (const item of rendered) {
    const href = item.href ?? "";
    const link: Element | null = directory.querySelector(`a[href="${href}"]`);
    assert.ok(link instanceof HTMLElement, href);
    assert.equal(item.name, item.label);
    assertDirectoryCard(link, href);
    const signature: string = link.querySelector(".directory-card-mark img")?.getAttribute("src") ?? "";
    assert.equal(signature.length > 0, true, href);
    assert.equal(seen.has(signature), false, href);
    seen.add(signature);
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
  assert.match(css, /\.directory\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /\.directory\s*\{[^}]*gap:\s*var\(--snicol-space-6\)/);
  assert.match(css, /\.directory-card-frame\s*\{[^}]*align-items:\s*center/);
  assert.doesNotMatch(css, /\.directory-card-frame\s*\{[^}]*min-height:/);
  assert.match(css, /\.directory-card-frame\s*\{[^}]*overflow:\s*hidden/);
  assert.match(css, /\.directory-card-frame\s*\{[^}]*padding:\s*var\(--snicol-space-6\)/);
  assert.match(css, /\.directory-card-frame\s*\{[^}]*gap:\s*var\(--snicol-space-4\)/);
  assert.match(css, /\.directory-card-kicker\s*\{[^}]*font-size:\s*11px/);
  assert.match(css, /\.directory-card-kicker\s*\{[^}]*letter-spacing:\s*0\.08em/);
  assert.match(css, /\.directory-card-kicker\s*\{[^}]*font-weight:\s*var\(--snicol-font-weight-semibold\)/);
  assert.match(css, /\.directory-card-kicker\s*\{[^}]*color:\s*var\(--muted-foreground\)/);
  assert.match(css, /\.directory-card-kicker\s*\{[^}]*text-transform:\s*uppercase/);
  assert.match(css, /\.directory-card-kicker\s*\{[^}]*margin:\s*var\(--snicol-space-1\)/);
  assert.match(css, /\.directory-card-description\s*\{[^}]*margin:\s*var\(--snicol-space-2\)/);
  assert.match(css, /\.directory-card-description\s*\{[^}]*overflow:\s*hidden/);
  assert.match(css, /\.directory-card-description\s*\{[^}]*color:\s*var\(--muted-foreground\)/);
  assert.match(css, /\.directory-card-description\s*\{[^}]*font-size:\s*var\(--snicol-text-sm\)/);
  assert.match(css, /\.directory-card-description\s*\{[^}]*line-clamp:\s*2/);
  assert.match(css, /\.directory-card-description\s*\{[^}]*text-overflow:\s*ellipsis/);
  assert.match(css, /\.directory-card-mark\s*\{[^}]*width:\s*96px/);
  assert.match(css, /\.directory-card-mark\s*\{[^}]*height:\s*96px/);
  assert.match(css, /\.directory-card-mark\s*\{[^}]*background:\s*var\(--muted\)/);
  assert.match(css, /\.directory-card-mark\s*\{[^}]*box-shadow:\s*0 0 0 2px var\(--border\)/);
  assert.match(css, /\.directory-card-mark\s*\{[^}]*border-radius:\s*var\(--snicol-radius-pill\)/);
  assert.match(css, /\.directory-card-mark img\s*\{[^}]*object-fit:\s*contain/);
  assert.match(css, /\.directory-card-mark img\s*\{[^}]*width:\s*100%/);
  assert.match(css, /\.directory-card-mark img\s*\{[^}]*height:\s*100%/);
  assert.doesNotMatch(css, /directory-card-image|mask-image/);
  assert.match(css, /\.directory-card:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--ring\)/);
  assert.match(css, /\.directory-card:focus-visible\s*\{[^}]*outline-offset:\s*3px/);
  assert.doesNotMatch(css, /\.directory-card-frame\s*\{[^}]*outline:/);
  assert.doesNotMatch(css, /directory-card-mark\s*\{[^}]*(?:128|160)px/);
  assert.match(css, /@media \(min-width: 900px\)\s*\{\s*\.directory\s*\{[^}]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.doesNotMatch(css, /\.directory\s*\{[^}]*repeat\(3/);
  const hoverAt = css.indexOf(".directory-card:hover .directory-card-frame");
  const reduceAt = css.indexOf("@media (prefers-reduced-motion: reduce)");
  assert.ok(hoverAt > 0 && reduceAt > hoverAt);
  const hover = css.slice(hoverAt, css.indexOf("}", hoverAt));
  assert.match(hover, /border-color:\s*color-mix\(in srgb, var\(--ring\) 40%, var\(--border\)\)/);
  assert.doesNotMatch(hover, /box-shadow:/);
  assert.doesNotMatch(hover, /transform:/);
  const reduce = css.slice(reduceAt, css.indexOf("}", css.indexOf("transform: none", reduceAt)) + 1);
  assert.match(reduce, /\.directory-card:hover,\s*\n\s*\.directory-card:hover \.directory-card-frame\s*\{[^}]*transform:\s*none/);
  assert.doesNotMatch(reduce, /box-shadow|border-color/);
  assert.doesNotMatch(css, /\.directory-mark|\.directory-heading|\.directory-link\[data-variant="text"\]|data-fallback|translateY\(/);
  const pageSource = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
  const directorySource = readFileSync(new URL("./home-directory.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(pageSource, /readCurrentSession|cookies\(/);
  assert.doesNotMatch(pageSource, /signedIn=\{false\}/);
  assert.match(pageSource, /<HomeContent posts=\{posts\} \/>/);
  assert.match(directorySource, /useDiscoveredSignedIn/);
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

test("the signed-in directory adds Notes, Journal, CMS, and Admin from the menu", async () => {
  await renderHome(jsonFetch({ docs: [] }), true);
  const rendered = renderedCards();
  const expected = expectedCards(true);
  assert.deepEqual(rendered.map(({ label, href, section }) => ({ label, href, section })), expected);
  assert.deepEqual(
    rendered.map(({ label }) => label),
    ["Blog", "Today I Learned", "Notes", "Journal", "Portfolio", "Design", "CLI", "Kindoo", "Family Story", "About", "Now", "Uses", "Resume", "Admin", "CMS"],
  );
  assert.deepEqual(
    rendered.map(({ section }) => section),
    ["Writing", "Writing", "Writing", "Writing", "Work", "Work", "Work", "Work", "Work", "About me", "About me", "About me", "About me", "Account", "Editor"],
  );
  assert.equal(document.querySelector('a[href="/login"]'), null);
  assert.equal(document.querySelector(".directory")?.textContent?.includes("Sign out"), false);
  const seen = new Set<string>();
  for (const item of rendered) {
    const href = item.href ?? "";
    const link: Element | null = document.querySelector(`a[href="${href}"]`);
    assert.ok(link instanceof HTMLElement, href);
    assert.equal(item.name, item.label);
    assertDirectoryCard(link, href);
    const signature: string = link.querySelector(".directory-card-mark img")?.getAttribute("src") ?? "";
    assert.equal(signature.length > 0, true, href);
    assert.equal(seen.has(signature), false, href);
    seen.add(signature);
  }
  for (const copy of inventedDirectoryCopy) {
    assert.equal(document.querySelector(".directory")?.textContent?.includes(copy), false, copy);
  }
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
    assert.equal(screen.getAllByRole("link").length, menuPageGroups(false, ["Home", "Sign out"]).flatMap((group) => group.items).length);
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
  assert.ok(hero);
  assert.ok(section);
  assert.notEqual(hero.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING, 0);
  assert.equal(section.parentElement, hero.parentElement);
  assert.equal(section.nextElementSibling, null);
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
  assert.match(css, /\.latest-writing\s*\{[^}]*margin-top:\s*var\(--snicol-space-12\)/);
  assert.match(css, /\.latest-writing\s*\{[^}]*max-width:\s*var\(--snicol-measure\)/);
  assert.match(css, /\.latest-writing\s*\{[^}]*padding-bottom:\s*var\(--snicol-space-8\)/);
  assert.match(css, /min-width:\s*80rem\)\s*\{[^}]*\.latest-writing\s*\{[^}]*margin-top:\s*var\(--snicol-space-16\)/);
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
