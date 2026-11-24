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
const { siteRoutes, siteMenuRoutes, signInRoute, siteFooterRoutes, siteContacts, siteCopyright } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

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
      { id: "about", label: "About", path: "/about" },
      { id: "now", label: "Now", path: "/now" },
      { id: "resume", label: "Resume", path: "/resume" },
    ],
  );
  assert.deepEqual(signInRoute, { id: "sign-in", label: "Sign in", path: "/login" });
  assert.equal(siteMenuRoutes.some((route) => route.path === "/login" || route.path === "/admin"), false);
});

test("the footer lists Blog after Portfolio", () => {
  assert.deepEqual(
    siteFooterRoutes.map(({ id, path }) => ({ id, path })),
    [
      { id: "home", path: "/" },
      { id: "work", path: "/portfolio" },
      { id: "blog", path: "/blog" },
      { id: "design", path: "/design" },
      { id: "about", path: "/about" },
      { id: "now", path: "/now" },
      { id: "resume", path: "/resume" },
    ],
  );
  assert.equal(siteFooterRoutes.findIndex((route) => route.path === "/blog"), 2);
  assert.equal(siteFooterRoutes.find((route) => route.id === "work")?.label, "Portfolio");
  assert.deepEqual(siteContacts, [
    { id: "email", label: "spencer.nicol@gmail.com", href: "mailto:spencer.nicol@gmail.com" },
    { id: "linkedin", label: "linkedin.com/in/snicol21", href: "https://www.linkedin.com/in/snicol21" },
    { id: "github", label: "github.com/snicol21", href: "https://github.com/snicol21" },
  ]);
  assert.equal(siteCopyright, "© 2026 Spencer Nicol");
  assert.equal(JSON.stringify(siteContacts).includes("x.com"), false);
  assert.equal(JSON.stringify(siteContacts).includes("twitter"), false);
});
