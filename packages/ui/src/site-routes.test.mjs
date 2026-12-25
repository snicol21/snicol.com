import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { ModuleKind, ScriptTarget, transpileModule } = require("typescript");
const source = await readFile(new URL("./site-routes.ts", import.meta.url), "utf8");
const compiled = transpileModule(source, {
  compilerOptions: {
    module: ModuleKind.ESNext,
    target: ScriptTarget.ES2022,
  },
}).outputText;
const {
  siteRoutes,
  siteMenuRoutes,
  signInRoute,
  siteContacts,
  siteCopyright,
  visibleSiteMenuGroups,
  visibleDirectoryGroups,
  visibleFooterGroups,
  menuLinkIsCurrent,
  pageHeaderLabel,
  pageHeading,
  pageListing,
  routeCrumb,
  crumbTrail,
  parentPath,
  backTarget,
  appPathname,
  showsBackControl,
  backControlAriaLabel,
  showsStandaloneBack,
  initialInAppDepth,
  navigationBack,
  readInAppDepth,
  stateWithDepth,
} = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

test("siteRoutes registers home, portfolio, blog, and design in that order", () => {
  assert.deepEqual(
    siteRoutes.map(({ id, label, path }) => ({ id, label, path })),
    [
      { id: "home", label: "Home", path: "/" },
      { id: "work", label: "Portfolio", path: "/portfolio" },
      { id: "blog", label: "Blog", path: "/blog" },
      { id: "design", label: "Design", path: "/design" },
    ],
  );
});

test("siteRoutes ids and paths are unique", () => {
  assert.equal(new Set(siteRoutes.map((route) => route.id)).size, siteRoutes.length);
  assert.equal(new Set(siteRoutes.map((route) => route.path)).size, siteRoutes.length);
});

test("the site menu keeps the primary routes, then About, Now, Uses, and Resume, with Sign in separate", () => {
  assert.deepEqual(
    siteMenuRoutes.map(({ id, label, path }) => ({ id, label, path })),
    [
      { id: "home", label: "Home", path: "/" },
      { id: "work", label: "Portfolio", path: "/portfolio" },
      { id: "blog", label: "Blog", path: "/blog" },
      { id: "design", label: "Design", path: "/design" },
      { id: "til", label: "Today I Learned", path: "/til" },
      { id: "cli", label: "CLI", path: "/cli" },
      { id: "about", label: "About", path: "/about" },
      { id: "now", label: "Now", path: "/now" },
      { id: "uses", label: "Uses", path: "/uses" },
      { id: "resume", label: "Resume", path: "/resume" },
    ],
  );
  assert.deepEqual(signInRoute, { id: "sign-in", label: "Sign in", path: "/login" });
  assert.equal(
    siteMenuRoutes.some((route) => ["/login", "/admin", "/notes", "/journal", "/cms"].includes(route.path)),
    false,
  );
});

test("the grouped menu keeps public rows in order and omits private rows until signed in", () => {
  const labels = (signedIn) =>
    visibleSiteMenuGroups(signedIn).map((group) => ({
      label: group.label,
      items: group.items.map((item) => item.label),
    }));
  assert.deepEqual(labels(false), [
    { label: "Writing", items: ["Blog", "Today I Learned"] },
    { label: "Work & Apps", items: ["Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose"] },
    { label: "About", items: ["About", "Now", "Uses", "Resume"] },
    { label: "Account", items: ["Sign in"] },
  ]);
  assert.deepEqual(labels(true), [
    { label: "Writing", items: ["Blog", "Today I Learned"] },
    { label: "Work & Apps", items: ["Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose"] },
    { label: "About", items: ["About", "Now", "Uses", "Resume"] },
    { label: "Account", items: ["Notes", "Journal", "Admin", "Security", "CMS", "Sign out"] },
  ]);
  const signedOut = JSON.stringify(visibleSiteMenuGroups(false));
  assert.equal(signedOut.includes("/login"), true);
  assert.equal(signedOut.includes("Account"), true);
  for (const token of ["/notes", "/journal", "/cms", "/admin", "/account/security", "Sign out"]) {
    assert.equal(signedOut.includes(token), false, token);
  }
  const signedIn = JSON.stringify(visibleSiteMenuGroups(true));
  assert.equal(signedIn.includes("/login"), false);
  const signedInItems = visibleSiteMenuGroups(true).flatMap((group) => group.items);
  assert.deepEqual(signedInItems.at(-1), { kind: "sign-out", label: "Sign out", action: "/logout" });
  assert.equal(signedInItems.at(-2)?.label, "CMS");
  assert.equal(visibleSiteMenuGroups(true).find((group) => group.label === "Account")?.items.some((item) => item.kind === "sign-out"), true);
});

test("each menu page uses the destination eyebrow as its group and the h1 as its label", () => {
  for (const signedIn of [false, true]) {
    for (const group of visibleSiteMenuGroups(signedIn)) {
      for (const item of group.items) {
        if (item.kind === "sign-out") continue;
        if (item.kind === "external") {
          assert.equal(group.label, "Work & Apps");
          if (item.id === "kindoo") {
            assert.equal(item.label, "Kindoo");
            assert.equal(item.href, "https://kindoo.snicol.com");
          } else if (item.id === "family-story") {
            assert.equal(item.label, "Family Story");
            assert.equal(item.href, "https://family.snicol.com");
          } else {
            assert.equal(item.id, "leisel-rose");
            assert.equal(item.label, "Leisel Rose");
            assert.equal(item.href, "https://leiselrose.com");
          }
          continue;
        }
        const listing = pageListing(item.path);
        assert.equal(item.label, listing.subtitle, item.path);
        const expectedGroup =
          item.kind === "page" && item.audience === "signed-in"
            ? "Account"
            : listing.label === "Work"
              ? "Work & Apps"
              : listing.label === "About me"
                ? "About"
                : listing.label;
        assert.equal(group.label, expectedGroup, item.path);
        assert.equal(pageHeading(item.path), listing.subtitle, item.path);
      }
    }
  }
  assert.deepEqual(pageListing("/cms"), {
    label: "Editor",
    subtitle: "CMS",
    description: "Write posts, notes, and journal entries.",
  });
  assert.deepEqual(
    {
      "/blog": pageListing("/blog").description,
      "/til": pageListing("/til").description,
      "/notes": pageListing("/notes").description,
      "/journal": pageListing("/journal").description,
      "/portfolio": pageListing("/portfolio").description,
      "/design": pageListing("/design").description,
      "/cli": pageListing("/cli").description,
      "/about": pageListing("/about").description,
      "/now": pageListing("/now").description,
      "/uses": pageListing("/uses").description,
      "/resume": pageListing("/resume").description,
      "/login": pageListing("/login").description,
      "/admin": pageListing("/admin").description,
      "/account/security": pageListing("/account/security").description,
    },
    {
      "/blog": "Longer articles on software and engineering.",
      "/til": "Short notes, links, and things I just learned.",
      "/notes": "My private notes, with pins and tags.",
      "/journal": "My private journal, grouped by date.",
      "/portfolio": "Eight projects, from Mayo Clinic to Leisel Rose.",
      "/design": "The tokens and components behind this site.",
      "/cli": "My terminal command for posts, notes, and journal.",
      "/about": "Who I am, where I live, how to reach me.",
      "/now": "What I'm building and focused on right now.",
      "/uses": "The software, stack, and workflow behind this site.",
      "/resume": "Roles at Mayo Clinic, b.well, and Health Catalyst.",
      "/login": "Sign in to see notes, journal, and the CMS.",
      "/admin": "People, section access, and sessions.",
      "/account/security": "Passkeys, authenticator backup, and sessions.",
    },
  );
  assert.notEqual(pageListing("/cms").subtitle, "Edit blog posts in Payload.");
});

test("section links follow the active section, and page links follow the pathname", () => {
  const home = { kind: "section", id: "home", label: "Home", path: "/" };
  const portfolio = { kind: "section", id: "work", label: "Portfolio", path: "/portfolio" };
  const admin = { kind: "page", audience: "signed-in", id: "admin", label: "Admin", path: "/admin" };
  assert.equal(menuLinkIsCurrent(home, { pathname: "/" }), false);
  assert.equal(menuLinkIsCurrent(home, { activeSection: "home", pathname: "/" }), true);
  assert.equal(menuLinkIsCurrent(home, { activeSection: "work", pathname: "/" }), false);
  assert.equal(menuLinkIsCurrent(portfolio, { activeSection: "work", pathname: "/" }), true);
  assert.equal(menuLinkIsCurrent(portfolio, { pathname: "/portfolio/this-site" }), false);
  assert.equal(menuLinkIsCurrent(portfolio, { activeSection: "work", pathname: "/portfolio/this-site" }), true);
  assert.equal(menuLinkIsCurrent(admin, { pathname: "/admin" }), true);
  assert.equal(menuLinkIsCurrent(admin, { pathname: "/admin/notes" }), true);
  assert.equal(menuLinkIsCurrent(admin, { pathname: "/administrator" }), false);
  assert.equal(menuLinkIsCurrent(admin, { pathname: "/admin-console" }), false);
});

test("the page header label is the route group and it is not the page name", () => {
  assert.equal(pageHeaderLabel("/"), "Spencer Nicol");
  for (const path of ["/blog", "/til", "/notes", "/journal"]) assert.equal(pageHeaderLabel(path), "Writing");
  for (const path of ["/portfolio", "/design", "/cli"]) assert.equal(pageHeaderLabel(path), "Work");
  for (const path of ["/about", "/now", "/uses", "/resume"]) assert.equal(pageHeaderLabel(path), "About me");
  for (const path of ["/login", "/admin", "/account/security"]) assert.equal(pageHeaderLabel(path), "Account");
  assert.equal(pageHeaderLabel("/cms"), "Editor");
  assert.notEqual(pageHeaderLabel("/cms"), routeCrumb("/cms", "current").label);
  assert.notEqual(pageHeaderLabel("/cli"), "CLI");
  assert.notEqual(pageHeaderLabel("/admin"), "Admin");
});

function menuLabels(groups) {
  return groups.map((group) => ({
    label: group.label,
    items: group.items.map((item) => item.label),
  }));
}

function withoutLabels(groups, omitted) {
  return groups
    .map((group) => ({
      label: group.label,
      items: group.items.filter((item) => !omitted.includes(item.label)).map((item) => item.label),
    }))
    .filter((group) => group.items.length > 0);
}

test("the home directory groups come from the menu", () => {
  for (const signedIn of [false, true]) {
    const menu = visibleSiteMenuGroups(signedIn);
    assert.deepEqual(menuLabels(visibleDirectoryGroups(signedIn)), withoutLabels(menu, ["Home", "Sign out", "Security"]));
  }
  assert.equal(visibleDirectoryGroups(true).some((group) => group.items.some((item) => item.label === "Home")), false);
});

test("the footer keeps public links only, whether signed in or signed out", () => {
  assert.deepEqual(menuLabels(visibleFooterGroups()), [
    { label: "Writing", items: ["Blog", "Today I Learned"] },
    { label: "Work & Apps", items: ["Portfolio", "Design", "CLI", "Kindoo", "Family Story", "Leisel Rose"] },
    { label: "About", items: ["Home", "About", "Now", "Uses", "Resume"] },
  ]);
  const footer = JSON.stringify(visibleFooterGroups());
  for (const token of ["/login", "/notes", "/journal", "/cms", "/admin", "/account/security", "Sign in", "Sign out", "Account", "Admin", "Security", "CMS"]) {
    assert.equal(footer.includes(token), false, token);
  }
  assert.equal(visibleFooterGroups().some((group) => group.items.some((item) => item.kind === "sign-out")), false);
});

test("crumb labels name the route, and Home is not the page title", () => {
  const labels = {
    "/": "Home",
    "/blog": "Blog",
    "/til": "Today I Learned",
    "/notes": "Notes",
    "/journal": "Journal",
    "/portfolio": "Portfolio",
    "/design": "Design",
    "/cli": "CLI",
    "/about": "About",
    "/now": "Now",
    "/uses": "Uses",
    "/resume": "Resume",
    "/login": "Sign in",
    "/admin": "Admin",
    "/account/security": "Security",
    "/cms": "CMS",
  };
  for (const [path, label] of Object.entries(labels)) {
    assert.deepEqual(routeCrumb(path, "ancestor"), { href: path, label });
    assert.deepEqual(routeCrumb(path, "current"), { label });
  }
  assert.notEqual(routeCrumb("/", "current").label, pageHeaderLabel("/"));
});

test("a crumb trail always starts with Home", () => {
  assert.deepEqual(crumbTrail(routeCrumb("/blog", "current")), [
    { href: "/", label: "Home" },
    { label: "Blog" },
  ]);
  assert.deepEqual(crumbTrail({ label: "A post" }, [routeCrumb("/blog", "ancestor")]), [
    { href: "/", label: "Home" },
    { href: "/blog", label: "Blog" },
    { label: "A post" },
  ]);
  assert.deepEqual(
    crumbTrail({ label: "New" }, [
      routeCrumb("/cms", "ancestor"),
      { href: "/cms/collections/posts", label: "Posts" },
    ]),
    [
      { href: "/", label: "Home" },
      { href: "/cms", label: "CMS" },
      { href: "/cms/collections/posts", label: "Posts" },
      { label: "New" },
    ],
  );
});

test("parent paths follow the spec examples", () => {
  const parents = {
    "/": "/",
    "/blog/post": "/blog",
    "/til": "/",
    "/notes/id": "/notes",
    "/journal/id": "/journal",
    "/portfolio/slug": "/portfolio",
    "/design/motion": "/design",
    "/design/catalog/slug": "/design",
    "/cms/collections/slug/id": "/cms/collections/slug",
    "/cms/collections/slug/create": "/cms/collections/slug",
    "/cms/collections/slug": "/cms",
    "/about": "/",
    "/now": "/",
    "/uses": "/",
    "/resume": "/",
    "/cli": "/",
    "/login": "/",
    "/admin": "/",
    "/account/security": "/",
    "/blog": "/",
    "/notes": "/",
    "/journal": "/",
    "/portfolio": "/",
    "/design": "/",
    "/cms": "/",
  };
  for (const [path, parent] of Object.entries(parents)) {
    assert.equal(parentPath(path), parent, path);
  }
  assert.equal(parentPath("/blog/post/"), "/blog");
  assert.equal(parentPath("/design/catalog/slug?preview=1"), "/design");
});

test("back uses history only for a same-origin in-app entry", () => {
  const origin = "https://snicol.com";
  const absent = { kind: "absent" };
  assert.deepEqual(
    backTarget({ pathname: "/blog/post", history: { inAppDepth: 0, navigation: absent, origin } }),
    { kind: "path", href: "/blog" },
  );
  assert.deepEqual(
    backTarget({ pathname: "/design/motion", history: { inAppDepth: 1, navigation: absent, origin } }),
    { kind: "history", delta: -1 },
  );
  assert.deepEqual(
    backTarget({
      pathname: "/cms/collections/posts",
      history: {
        inAppDepth: 2,
        navigation: { kind: "available", canGoBack: false, previousOrigin: null, delta: null },
        origin,
      },
    }),
    { kind: "path", href: "/cms" },
  );
  assert.deepEqual(
    backTarget({
      pathname: "/blog/post",
      history: {
        inAppDepth: 0,
        navigation: { kind: "available", canGoBack: true, previousOrigin: origin, delta: -1 },
        origin,
      },
    }),
    { kind: "history", delta: -1 },
  );
  assert.deepEqual(
    backTarget({
      pathname: "/about",
      history: {
        inAppDepth: 1,
        navigation: { kind: "available", canGoBack: true, previousOrigin: "https://example.com", delta: null },
        origin,
      },
    }),
    { kind: "path", href: "/" },
  );
  assert.equal(initialInAppDepth({ referrerOrigin: null, origin, historyLength: 1 }), 0);
  assert.equal(initialInAppDepth({ referrerOrigin: "https://example.com", origin, historyLength: 2 }), 0);
  assert.equal(initialInAppDepth({ referrerOrigin: origin, origin, historyLength: 2 }), 1);
  assert.equal(showsBackControl("/"), false);
  assert.equal(showsBackControl(undefined), false);
  assert.equal(showsBackControl(""), false);
  assert.equal(showsBackControl("/blog"), false);
  assert.equal(showsBackControl("/blog/post"), true);
  assert.equal(showsBackControl("/account/security"), true);
  assert.equal(showsBackControl("/design/motion"), true);
  assert.equal(backControlAriaLabel("/blog/post"), "Back to Blog");
  assert.equal(backControlAriaLabel("/account/security"), "Back to Home");
  assert.equal(backControlAriaLabel("/design/catalog/button"), "Back to Design");
});

test("first entry, push, back, then Back again opens the parent path", () => {
  const origin = "https://snicol.com";
  const absent = { kind: "absent" };
  let depth = initialInAppDepth({ referrerOrigin: null, origin, historyLength: 1 });
  assert.equal(depth, 0);
  const list = stateWithDepth({}, depth);
  assert.equal(readInAppDepth(list), 0);
  depth += 1;
  const doc = stateWithDepth(list, depth);
  assert.equal(readInAppDepth(doc), 1);
  assert.deepEqual(
    backTarget({
      pathname: "/cms/collections/posts/2",
      history: { inAppDepth: readInAppDepth(doc), navigation: absent, origin },
    }),
    { kind: "history", delta: -1 },
  );
  depth = readInAppDepth(list);
  assert.deepEqual(
    backTarget({
      pathname: "/cms/collections/posts",
      history: { inAppDepth: depth, navigation: absent, origin },
    }),
    { kind: "path", href: "/cms" },
  );
  assert.deepEqual(navigationBack(undefined), { kind: "absent" });
  assert.deepEqual(
    navigationBack({
      canGoBack: false,
      currentEntry: { index: 0 },
      entries: () => [{ url: "https://snicol.com/cms/collections/posts" }],
    }),
    { kind: "available", canGoBack: false, previousOrigin: null, delta: null },
  );
});

test("a hash or duplicate entry is not a page to go back to", () => {
  const origin = "https://snicol.com";
  const hashOnly = navigationBack({
    canGoBack: true,
    currentEntry: { index: 1, url: "https://snicol.com/blog/post#section" },
    entries: () => [
      { url: "https://snicol.com/blog/post" },
      { url: "https://snicol.com/blog/post#section" },
    ],
  });
  assert.equal(hashOnly.kind, "available");
  if (hashOnly.kind !== "available") return;
  assert.equal(hashOnly.previousOrigin, origin);
  assert.equal(hashOnly.delta, null);
  assert.deepEqual(
    backTarget({ pathname: "/blog/post", history: { inAppDepth: 1, navigation: hashOnly, origin } }),
    { kind: "path", href: "/blog" },
  );

  const pastHash = navigationBack({
    canGoBack: true,
    currentEntry: { index: 2, url: "https://snicol.com/blog/post#section" },
    entries: () => [
      { url: "https://snicol.com/" },
      { url: "https://snicol.com/blog/post" },
      { url: "https://snicol.com/blog/post#section" },
    ],
  });
  assert.deepEqual(
    backTarget({ pathname: "/blog/post", history: { inAppDepth: 1, navigation: pastHash, origin } }),
    { kind: "history", delta: -2 },
  );

  const duplicate = navigationBack({
    canGoBack: true,
    currentEntry: { index: 2, url: "https://snicol.com/blog/post?x=1" },
    entries: () => [
      { url: "https://snicol.com/blog" },
      { url: "https://snicol.com/blog/post?x=1" },
      { url: "https://snicol.com/blog/post?x=1#top" },
    ],
  });
  assert.deepEqual(
    backTarget({ pathname: "/blog/post", history: { inAppDepth: 0, navigation: duplicate, origin } }),
    { kind: "history", delta: -2 },
  );

  const leavesOrigin = navigationBack({
    canGoBack: true,
    currentEntry: { index: 1, url: "https://snicol.com/blog/post#section" },
    entries: () => [{ url: "https://example.com/from" }, { url: "https://snicol.com/blog/post#section" }],
  });
  assert.deepEqual(
    backTarget({ pathname: "/blog/post", history: { inAppDepth: 4, navigation: leavesOrigin, origin } }),
    { kind: "path", href: "/blog" },
  );
});

test("home, now, about steps back one entry", () => {
  const origin = "https://snicol.com";
  const stack = navigationBack({
    canGoBack: true,
    currentEntry: { index: 2, url: "https://snicol.com/about" },
    entries: () => [
      { url: "https://snicol.com/" },
      { url: "https://snicol.com/now" },
      { url: "https://snicol.com/about" },
    ],
  });
  assert.deepEqual(
    backTarget({ pathname: "/about", history: { inAppDepth: 2, navigation: stack, origin } }),
    { kind: "history", delta: -1 },
  );
});

test("portfolio and design indexes are public paths, not Home", () => {
  assert.equal(appPathname("/portfolio", "/"), "/portfolio");
  assert.equal(appPathname("/portfolio", "/clabsi"), "/portfolio/clabsi");
  assert.equal(appPathname("/design", "/"), "/design");
  assert.equal(appPathname("/design", "/motion"), "/design/motion");
  assert.equal(appPathname("/design", "/catalog/button"), "/design/catalog/button");
  assert.equal(parentPath(appPathname("/portfolio", "/")), "/");
  assert.equal(parentPath(appPathname("/design", "/catalog/button")), "/design");
  assert.equal(showsBackControl(appPathname("/portfolio", "/")), false);
  assert.equal(showsBackControl(appPathname("/design", "/")), false);
  assert.equal(showsBackControl(appPathname("/portfolio", "/clabsi")), true);
  assert.equal(showsBackControl(appPathname("/design", "/motion")), true);
});

test("the footer keeps the published contacts and copyright", () => {
  assert.deepEqual(siteContacts, [
    { id: "email", label: "spencer.nicol@gmail.com", href: "mailto:spencer.nicol@gmail.com" },
    { id: "linkedin", label: "linkedin.com/in/snicol21", href: "https://www.linkedin.com/in/snicol21" },
    { id: "github", label: "github.com/snicol21", href: "https://github.com/snicol21" },
  ]);
  assert.equal(siteCopyright, "© 2026 Spencer Nicol");
  assert.equal(JSON.stringify(siteContacts).includes("x.com"), false);
  assert.equal(JSON.stringify(siteContacts).includes("twitter"), false);
});

test("the standalone corner Back follows the top bar Back, except in the CMS", () => {
  for (const pathname of ["/blog/a", "/portfolio/clabsi", "/design/motion", "/notes/id", "/journal/id", "/account/security"]) {
    assert.equal(showsStandaloneBack(pathname), true, pathname);
  }
  for (const pathname of ["/blog", "/portfolio", "/design", "/notes", "/journal", "/admin", "/login", "/cli", "/uses"]) {
    assert.equal(showsStandaloneBack(pathname), false, pathname);
  }
  for (const pathname of ["/", "", undefined, "/cms", "/cms/", "/cms/collections/posts", "/cms/login"]) {
    assert.equal(showsStandaloneBack(pathname), false, String(pathname));
  }
});
