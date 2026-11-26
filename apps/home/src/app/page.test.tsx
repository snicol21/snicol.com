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
const { loadLatestPosts } = await import("../content/latest-posts");
const { visibleDirectoryGroups, visibleSiteMenuGroups } = await import("@snicol/ui/site-routes");
const { homePortraits } = await import("../content/portraits");

const portfolioPage = readFileSync(new URL("../../../portfolio/src/app/page.tsx", import.meta.url), "utf8");
const portfolioSuitAlt = portfolioPage.match(
  /src: "\/portfolio\/spencer_suit_cartoon\.jpg"[\s\S]*?alt: "([^"]+)"/,
)?.[1];
if (portfolioSuitAlt === undefined) throw new Error("portfolio suit alt missing");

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

const directoryCartoons: Record<string, { readonly src: string; readonly alt: string; readonly crop: string }> = {
  "/blog": {
    src: "/spencer_blog_cartoon.webp",
    alt: "Illustration of a bearded man in a black t-shirt typing on a laptop at a desk by a window.",
    crop: "circle",
  },
  "/notes": {
    src: "/spencer_notes_cartoon.webp",
    alt: "Illustration of a bearded man in a black t-shirt, seen from behind, pressing a yellow sticky note onto a wall of other notes.",
    crop: "circle",
  },
  "/journal": {
    src: "/spencer_journal_cartoon.webp",
    alt: "Illustration of a bearded man in a gray t-shirt sitting in bed at night, writing in an open journal by a lamp.",
    crop: "circle",
  },
  "/design": {
    src: "/spencer_design_cartoon.webp",
    alt: "Illustration of a bearded man on a stool, holding a tablet and placing a color swatch on a board of color cards.",
    crop: "circle",
  },
  "/portfolio": {
    src: "/portfolio/spencer_suit_cartoon.jpg",
    alt: portfolioSuitAlt,
    crop: "portrait",
  },
  "/about": {
    src: homePortraits.family.src,
    alt: homePortraits.family.alt,
    crop: "about",
  },
  "/now": {
    src: homePortraits.cardshow.src,
    alt: homePortraits.cardshow.alt,
    crop: "photo",
  },
  "/resume": {
    src: homePortraits.desk.src,
    alt: homePortraits.desk.alt,
    crop: "photo",
  },
};

const directoryTextPaths = new Set(["/login", "/admin"]);
const inventedDirectoryCopy = [
  "Work, education, volunteering, and how to reach me.",
  "A short list of what has my attention right now.",
  "Principal Platform Engineer, Salt Lake City, Utah",
  "Six pieces, shaped around people, not process.",
  "Tokens, type scale, motion, and component states for @snicol/ui.",
  "Private notes, with pins and tags.",
  "Private journal, grouped by date.",
  "Edit blog posts in Payload.",
];

function menuPageGroups(signedIn: boolean, omitted: readonly string[]) {
  return visibleSiteMenuGroups(signedIn)
    .map((group) => ({
      label: group.label,
      items: group.items.flatMap((item) => {
        if (item.kind === "sign-out" || omitted.includes(item.label)) return [];
        return [{ label: item.label, href: item.path }];
      }),
    }))
    .filter((group) => group.items.length > 0);
}

function renderedDirectory() {
  const directory = document.querySelector(".directory");
  assert.ok(directory instanceof HTMLElement);
  return [...directory.querySelectorAll("[role='group']")].map((group) => {
    const heading = group.querySelector(".directory-heading");
    assert.ok(heading instanceof HTMLElement);
    assert.equal(group.getAttribute("aria-labelledby"), heading.id);
    assert.ok(group.querySelector(":scope > ul"));
    const links = [...group.querySelectorAll("a")];
    assert.ok(links.length > 0, heading.textContent ?? undefined);
    return {
      label: heading.textContent,
      items: links.map((link) => ({
        label: link.querySelector(".directory-label")?.textContent,
        href: link.getAttribute("href"),
        name: link.getAttribute("aria-labelledby")
          ? document.getElementById(link.getAttribute("aria-labelledby") ?? "")?.textContent
          : null,
        hint: link.querySelector(".directory-hint")?.textContent ?? null,
      })),
    };
  });
}

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("the home layout reads the session on each request", () => {
  const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /export const dynamic = "force-dynamic"/);
  assert.match(layout, /readCurrentSession/);
  assert.match(layout, /signedIn=\{signedIn\}/);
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
  const rendered = renderedDirectory();
  const expected = menuPageGroups(false, ["Home", "Sign out"]);
  assert.deepEqual(
    rendered.map((group) => ({
      label: group.label,
      items: group.items.map((item) => ({ label: item.label, href: item.href })),
    })),
    expected,
  );
  assert.deepEqual(
    rendered.map((group) => ({
      label: group.label,
      items: group.items.map((item) => item.label),
    })),
    visibleDirectoryGroups(false).map((group) => ({
      label: group.label,
      items: group.items.map((item) => item.label),
    })),
  );
  const privateHrefs = ["/notes", "/journal", "/cms", "/admin", "/logout"];
  for (const href of privateHrefs) {
    assert.equal(document.querySelector(`a[href="${href}"]`), null, href);
  }
  assert.equal(directory.textContent?.includes("Account"), true);
  assert.equal(directory.textContent?.includes("CMS"), false);
  assert.equal(directory.textContent?.includes("Admin"), false);
  assert.equal(directory.querySelector('a[href="/login"] .directory-label')?.textContent, "Sign in");
  assert.equal(directory.querySelector('a[href="/login"]')?.getAttribute("data-variant"), "text");
  assert.equal(directory.querySelector('a[href="/login"] img'), null);
  assert.equal(directory.querySelector('a[href="/login"] .directory-mark'), null);
  assert.equal(document.querySelector(".portal"), null);
  assert.equal(directory.querySelector(".directory-hint"), null);
  for (const copy of inventedDirectoryCopy) {
    assert.equal(directory.textContent?.includes(copy), false, copy);
  }
  for (const src of ["/spencer_notes_cartoon.webp", "/spencer_journal_cartoon.webp"]) {
    assert.equal(directory.innerHTML.includes(src), false, src);
  }

  for (const group of rendered) {
    const heading: Element | undefined = [...directory.querySelectorAll(".directory-heading")].find(
      (node) => node.textContent === group.label,
    );
    assert.ok(heading instanceof HTMLElement);
    assert.equal(heading.closest("a, button"), null);
    assert.equal(heading.tabIndex < 0, true);
    for (const item of group.items) {
      const link: Element | null = directory.querySelector(`a[href="${item.href}"]`);
      assert.ok(link instanceof HTMLElement, item.href ?? undefined);
      assert.equal(item.name, item.label);
      assert.doesNotMatch(link.className, /snicol-press|snicol-card/);
      assert.equal(link.parentElement?.tagName, "LI");
      assert.equal(item.hint, null);
      const href = item.href ?? "";
      const cartoon = directoryCartoons[href];
      const mark: Element | null = link.querySelector(".directory-mark");
      if (directoryTextPaths.has(href)) {
        assert.equal(link.getAttribute("data-variant"), "text");
        assert.doesNotMatch(link.className, /snicol-lift/);
        assert.equal(mark, null);
        assert.equal(link.querySelector("img"), null);
        continue;
      }
      assert.equal(link.getAttribute("data-variant"), "card");
      assert.match(link.className, /snicol-lift/);
      assert.ok(mark instanceof HTMLElement);
      if (cartoon) {
        const image: Element | null = mark.querySelector("img");
        assert.ok(image instanceof HTMLElement);
        assert.equal(image.getAttribute("alt"), cartoon.alt);
        assert.equal(image.getAttribute("width"), "152");
        assert.equal(image.getAttribute("height"), "152");
        assert.match(
          decodeURIComponent(image.getAttribute("src") ?? ""),
          new RegExp(cartoon.src.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
        );
        if (href === "/portfolio") {
          assert.equal(image.getAttribute("src"), "/portfolio/spencer_suit_cartoon.jpg");
        }
        assert.equal(mark.getAttribute("data-crop"), cartoon.crop);
        assert.equal(mark.getAttribute("data-fallback"), null);
      } else {
        assert.equal(mark.getAttribute("data-fallback"), "true");
        assert.equal(mark.querySelector("img"), null);
        assert.ok(mark.querySelector("svg"));
        assert.equal(mark.querySelector("rect"), null);
      }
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
  assert.match(css, /\.directory-mark\s*\{[^}]*width:\s*152px/);
  assert.match(css, /\.directory-mark\s*\{[^}]*height:\s*152px/);
  assert.match(css, /\.directory-mark\s*\{[^}]*box-shadow:\s*var\(--snicol-shadow-subtle\), 0 0 0 2px var\(--border\)/);
  assert.match(css, /\.directory-mark img\s*\{[^}]*object-fit:\s*cover/);
  assert.doesNotMatch(css, /\.directory-mark img\s*\{[^}]*transform:\s*scale\(1\.06\)/);
  assert.match(css, /\.directory-mark\[data-crop="circle"\] img\s*\{[^}]*transform:\s*scale\(1\.04\)/);
  assert.match(
    css,
    /\.directory-mark\[data-crop="photo"\] img,\s*\n\.directory-mark\[data-crop="about"\] img,\s*\n\.directory-mark\[data-crop="portrait"\] img\s*\{[^}]*transform:\s*scale\(1\.06\)/,
  );
  assert.match(css, /\.directory-mark\[data-crop="about"\] img\s*\{[^}]*object-position:\s*center 28%/);
  assert.match(css, /\.directory-mark\[data-crop="portrait"\] img\s*\{[^}]*object-position:\s*50% 15%/);
  assert.match(css, /\.directory-group ul\s*\{[^}]*justify-items:\s*center/);
  assert.doesNotMatch(css, /\.directory-group li:has\(> a\[data-variant="text"\]\)/);
  assert.match(css, /\.directory-link\[data-variant="text"\]\s*\{[^}]*min-width:\s*2\.75rem/);
  assert.match(css, /\.directory-mark\[data-fallback\]\s*\{[^}]*background:\s*var\(--brand\)/);
  assert.match(css, /\.directory-link:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--ring\)/);
  assert.match(css, /\.directory-link\s*\{[^}]*width:\s*fit-content/);
  assert.match(css, /a\.directory-link\[data-variant="card"\]:hover\s*\{[^}]*background-color:\s*transparent/);
  assert.doesNotMatch(css, /\.directory-hint|filter:\s*invert|translateY\(/);
  assert.match(css, /\.directory-group \+ \.directory-group\s*\{[^}]*border-top:\s*1px solid var\(--border\)/);
  assert.match(css, /\.directory-group \+ \.directory-group\s*\{[^}]*margin-top:\s*var\(--snicol-space-6\)/);
  assert.match(css, /\.directory-group \+ \.directory-group\s*\{[^}]*padding-top:\s*var\(--snicol-space-3\)/);
  assert.match(css, /\.directory-group\s*\{[^}]*gap:\s*var\(--snicol-space-4\)/);
  assert.match(css, /\.directory-heading\s*\{[^}]*font-size:\s*11px;/);
  assert.match(css, /\.directory-heading\s*\{[^}]*letter-spacing:\s*0\.08em;/);
  assert.match(css, /\.directory-heading\s*\{[^}]*font-weight:\s*var\(--snicol-font-weight-semibold\)/);
  assert.match(css, /\.directory-heading\s*\{[^}]*color:\s*var\(--muted-foreground\)/);
  assert.match(css, /\.directory-heading\s*\{[^}]*text-transform:\s*uppercase/);
  assert.match(css, /\.directory-label\s*\{[^}]*font-size:\s*var\(--snicol-text-xl\)/);
  assert.match(css, /\.directory-link\s*\{[^}]*min-height:\s*2\.75rem;/);
  assert.match(css, /\.directory-group ul\s*\{[^}]*gap:\s*var\(--snicol-space-6\)/);
  assert.match(css, /@media \(min-width: 500px\)[\s\S]*?\.directory-group ul\s*\{[^}]*repeat\(2,/);
  assert.match(css, /@media \(min-width: 500px\)[\s\S]*?\.directory-group ul\s*\{[^}]*gap:\s*var\(--snicol-space-6\)/);
  assert.match(css, /@media \(min-width: 1280px\)[\s\S]*?\.directory-group ul\s*\{[^}]*repeat\(3,/);
  assert.match(css, /@media \(min-width: 1280px\)[\s\S]*?\.directory-group ul\s*\{[^}]*gap:\s*var\(--snicol-space-8\)/);
  const pageSource = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
  const directorySource = readFileSync(new URL("./home-directory.tsx", import.meta.url), "utf8");
  assert.match(pageSource, /readCurrentSession/);
  assert.match(pageSource, /HomeDirectory/);
  assert.match(directorySource, /visibleDirectoryGroups/);
  assert.doesNotMatch(directorySource, /directoryDescription|directory-hint/);
  const favicon = readFileSync(new URL("../../public/favicon.svg", import.meta.url), "utf8");
  const glyph = favicon.match(/<path class="glyph"[^>]* d="([^"]+)"/)?.[1];
  assert.ok(glyph);
  assert.equal(directorySource.includes(glyph), true);
  assert.equal(directorySource.includes("<rect"), false);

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
  const rendered = renderedDirectory();
  assert.deepEqual(
    rendered.map((group) => ({
      label: group.label,
      items: group.items.map((item) => ({ label: item.label, href: item.href })),
    })),
    menuPageGroups(true, ["Home", "Sign out"]),
  );
  const writing = rendered.find((group) => group.label === "Writing");
  const account = rendered.find((group) => group.label === "Account");
  const cms = rendered.find((group) => group.label === "CMS");
  assert.deepEqual(
    writing?.items.map((item) => item.label),
    ["Blog", "Notes", "Journal"],
  );
  assert.deepEqual(
    account?.items.map((item) => item.label),
    ["Admin"],
  );
  assert.deepEqual(
    cms?.items.map((item) => item.label),
    ["CMS"],
  );
  assert.equal(rendered.some((group) => group.label === "Main"), false);
  assert.equal(document.querySelector('a[href="/login"]'), null);
  const admin = document.querySelector('a[href="/admin"]');
  assert.ok(admin instanceof HTMLElement);
  assert.equal(admin.getAttribute("data-variant"), "text");
  assert.doesNotMatch(admin.className, /snicol-lift/);
  assert.equal(admin.querySelector("img"), null);
  assert.equal(admin.querySelector(".directory-mark"), null);
  const cmsLink = document.querySelector('a[href="/cms"]');
  assert.ok(cmsLink instanceof HTMLElement);
  assert.equal(cmsLink.querySelector(".directory-mark")?.getAttribute("data-fallback"), "true");
  assert.equal(cmsLink.querySelector("img"), null);
  assert.ok(cmsLink.querySelector("svg"));
  assert.equal(cmsLink.querySelector("rect"), null);
  for (const href of ["/notes", "/journal", "/blog", "/design"] as const) {
    const image = document.querySelector(`a[href="${href}"] img`);
    assert.ok(image instanceof HTMLElement, href);
    assert.equal(image.getAttribute("alt"), directoryCartoons[href]?.alt);
    assert.match(decodeURIComponent(image.getAttribute("src") ?? ""), new RegExp(directoryCartoons[href]?.src.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") ?? "$^"));
  }
  assert.equal(document.querySelector(".directory")?.textContent?.includes("Sign out"), false);
  assert.equal(document.querySelector(".directory-hint"), null);
  assert.equal(document.querySelector('a[href="/blog"] .directory-hint'), null);
  assert.equal(document.querySelector('a[href="/admin"] .directory-hint'), null);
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
