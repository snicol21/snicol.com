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

test("the site menu keeps the primary routes, then About, Now, and Resume, with Sign in separate", () => {
  assert.deepEqual(
    siteMenuRoutes.map(({ id, label, path }) => ({ id, label, path })),
    [
      { id: "home", label: "Home", path: "/" },
      { id: "work", label: "Portfolio", path: "/portfolio" },
      { id: "blog", label: "Blog", path: "/blog" },
      { id: "design", label: "Design", path: "/design" },
      { id: "cli", label: "CLI", path: "/cli" },
      { id: "about", label: "About", path: "/about" },
      { id: "now", label: "Now", path: "/now" },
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
    { label: "Writing", items: ["Blog"] },
    { label: "Work", items: ["Portfolio", "Design", "CLI"] },
    { label: "About me", items: ["About", "Now", "Resume"] },
    { label: "Account", items: ["Sign in"] },
  ]);
  assert.deepEqual(labels(true), [
    { label: "Writing", items: ["Blog", "Notes", "Journal"] },
    { label: "Work", items: ["Portfolio", "Design", "CLI"] },
    { label: "About me", items: ["About", "Now", "Resume"] },
    { label: "Account", items: ["Admin", "Sign out"] },
    { label: "CMS", items: ["CMS"] },
  ]);
  const signedOut = JSON.stringify(visibleSiteMenuGroups(false));
  assert.equal(signedOut.includes("/login"), true);
  assert.equal(signedOut.includes("Account"), true);
  for (const token of ["/notes", "/journal", "/cms", "/admin", "Sign out"]) {
    assert.equal(signedOut.includes(token), false, token);
  }
  const signedIn = JSON.stringify(visibleSiteMenuGroups(true));
  assert.equal(signedIn.includes("/login"), false);
  const account = visibleSiteMenuGroups(true).find((group) => group.label === "Account");
  assert.deepEqual(account?.items.at(-1), { kind: "sign-out", label: "Sign out", action: "/logout" });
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
  for (const path of ["/blog", "/notes", "/journal"]) assert.equal(pageHeaderLabel(path), "Writing");
  for (const path of ["/portfolio", "/design", "/cli"]) assert.equal(pageHeaderLabel(path), "Work");
  for (const path of ["/about", "/now", "/resume"]) assert.equal(pageHeaderLabel(path), "About me");
  for (const path of ["/login", "/admin"]) assert.equal(pageHeaderLabel(path), "Account");
  assert.equal(pageHeaderLabel("/cms"), "CMS");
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

test("the home directory and footer groups come from the menu", () => {
  for (const signedIn of [false, true]) {
    const menu = visibleSiteMenuGroups(signedIn);
    assert.deepEqual(menuLabels(visibleDirectoryGroups(signedIn)), withoutLabels(menu, ["Home", "Sign out"]));
    assert.deepEqual(menuLabels(visibleFooterGroups(signedIn)), withoutLabels(menu, ["Sign out"]));
  }
  const signedOutFooter = JSON.stringify(visibleFooterGroups(false));
  assert.equal(signedOutFooter.includes("/login"), true);
  assert.equal(signedOutFooter.includes("Account"), true);
  for (const token of ["/notes", "/journal", "/cms", "/admin", "Sign out"]) {
    assert.equal(signedOutFooter.includes(token), false, token);
  }
  assert.equal(JSON.stringify(visibleFooterGroups(true)).includes("/login"), false);
  assert.equal(visibleFooterGroups(false).some((group) => group.label === "Admin"), false);
  assert.equal(visibleDirectoryGroups(true).some((group) => group.items.some((item) => item.label === "Home")), false);
  assert.equal(visibleFooterGroups(true).some((group) => group.items.some((item) => item.kind === "sign-out")), false);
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
