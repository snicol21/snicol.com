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
const { siteRoutes } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

test("siteRoutes registers exactly home, work, and design with their labels and public paths", () => {
  assert.deepEqual(
    siteRoutes.map(({ id, label, path }) => ({ id, label, path })),
    [
      { id: "home", label: "Home", path: "/" },
      { id: "work", label: "Work", path: "/portfolio" },
      { id: "design", label: "Design", path: "/design" },
    ],
  );
});

test("siteRoutes ids and paths are unique", () => {
  assert.equal(new Set(siteRoutes.map((route) => route.id)).size, siteRoutes.length);
  assert.equal(new Set(siteRoutes.map((route) => route.path)).size, siteRoutes.length);
});
