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
const { themeBootstrapScript, themeStorageKey } = await import(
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

test("backdrop query selects 1, 2, or 3 and ignores anything else", () => {
  const cases = [
    ["", null],
    ["?backdrop=1", "1"],
    ["?backdrop=2", "2"],
    ["?backdrop=3", "3"],
    ["?backdrop=4", null],
    ["?backdrop=0", null],
    ["?backdrop=2&x=1", "2"],
    ["?other=2", null],
  ];
  for (const [search, expected] of cases) {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {
      runScripts: "outside-only",
      url: `http://localhost/${search}`,
    });
    dom.window.matchMedia = () => ({ matches: true });
    dom.window.eval(themeBootstrapScript);
    assert.equal(dom.window.document.documentElement.getAttribute("data-backdrop"), expected);
    assert.equal(dom.window.document.documentElement.hasAttribute("data-wordmark-play"), false);
    dom.window.close();
  }
});

test("wordmark intro arms only when the reader allows motion", () => {
  for (const reduce of [false, true]) {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {
      runScripts: "outside-only",
      url: "http://localhost/",
    });
    dom.window.matchMedia = (query) => ({ matches: reduce && String(query).includes("reduce") });
    dom.window.eval(themeBootstrapScript);
    assert.equal(dom.window.document.documentElement.hasAttribute("data-wordmark-play"), !reduce);
    assert.equal(dom.window.document.documentElement.hasAttribute("data-backdrop"), false);
    dom.window.close();
  }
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
