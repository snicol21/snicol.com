import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const require = createRequire(import.meta.url);
const { ModuleKind, ScriptTarget, transpileModule } = require("typescript");
const source = await readFile(new URL("./theme.ts", import.meta.url), "utf8");
const compiled = transpileModule(source, {
  compilerOptions: {
    module: ModuleKind.ESNext,
    target: ScriptTarget.ES2022,
  },
}).outputText;
const { themeBootstrapScript, themeStorageKey, introStorageKey } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

test("theme bootstrap applies stored light and dark preferences before app code runs", () => {
  for (const preference of ["light", "dark"]) {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {
      runScripts: "outside-only",
      url: "http://localhost/",
    });
    dom.window.localStorage.setItem(themeStorageKey, preference);
    dom.window.eval(themeBootstrapScript);
    assert.equal(dom.window.document.documentElement.getAttribute("data-theme"), preference);
    dom.window.close();
  }
});

function introDom({ seen = null, reduce = false } = {}) {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    runScripts: "outside-only",
    url: "http://localhost/",
  });
  dom.window.matchMedia = (query) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  });
  if (seen) dom.window.sessionStorage.setItem(introStorageKey, seen);
  return dom;
}

test("the intro flag plays once per tab and skips reduced motion", () => {
  const first = introDom();
  first.window.eval(themeBootstrapScript);
  assert.equal(first.window.document.documentElement.getAttribute("data-intro"), "play");
  assert.equal(first.window.sessionStorage.getItem(introStorageKey), "1");
  first.window.document.documentElement.removeAttribute("data-intro");
  first.window.eval(themeBootstrapScript);
  assert.equal(first.window.document.documentElement.hasAttribute("data-intro"), false);
  first.window.close();

  const again = introDom({ seen: "1" });
  again.window.eval(themeBootstrapScript);
  assert.equal(again.window.document.documentElement.hasAttribute("data-intro"), false);
  again.window.close();

  const reduced = introDom({ reduce: true });
  reduced.window.eval(themeBootstrapScript);
  assert.equal(reduced.window.document.documentElement.hasAttribute("data-intro"), false);
  assert.equal(reduced.window.sessionStorage.getItem(introStorageKey), null);
  reduced.window.close();
});

test("theme bootstrap leaves the system preference to CSS media queries", () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    runScripts: "outside-only",
    url: "http://localhost/",
  });
  dom.window.localStorage.setItem(themeStorageKey, "system");
  dom.window.eval(themeBootstrapScript);
  assert.equal(dom.window.document.documentElement.hasAttribute("data-theme"), false);
  dom.window.close();
});
