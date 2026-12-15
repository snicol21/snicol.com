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
const { themeBootstrapScript, themeChangeEvent, themeStorageKey, wordmarkSessionKey } = await import(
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

test("wordmark intro arms only when the reader allows motion", () => {
  for (const reduce of [false, true]) {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", {
      runScripts: "outside-only",
      url: "http://localhost/",
    });
    dom.window.matchMedia = (query) => ({ matches: reduce && String(query).includes("reduce") });
    dom.window.eval(themeBootstrapScript);
    assert.equal(dom.window.document.documentElement.hasAttribute("data-wordmark-play"), !reduce);
    dom.window.close();
  }
});

test("wordmark intro plays once per session on the same origin", () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    runScripts: "outside-only",
    url: "http://localhost/",
  });
  dom.window.matchMedia = () => ({ matches: false });
  dom.window.eval(themeBootstrapScript);
  assert.equal(dom.window.document.documentElement.hasAttribute("data-wordmark-play"), true);
  assert.equal(dom.window.sessionStorage.getItem(wordmarkSessionKey), "1");
  dom.window.document.documentElement.removeAttribute("data-wordmark-play");
  dom.window.eval(themeBootstrapScript);
  assert.equal(dom.window.document.documentElement.hasAttribute("data-wordmark-play"), false);
  dom.window.close();
});

test("theme change event is the name the display control dispatches", () => {
  assert.equal(themeChangeEvent, "snicol-design-theme-change");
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

function arrivalWindow(url, html = "<!doctype html><html><body></body></html>") {
  const dom = new JSDOM(html, { runScripts: "outside-only", url });
  dom.window.matchMedia = (query) => ({ matches: String(query).includes("reduce") && dom.window.__reduce === true });
  dom.window.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
  dom.window.cancelAnimationFrame = (id) => clearTimeout(id);
  return dom;
}

function click(dom, selector, init = {}) {
  const node = dom.window.document.querySelector(selector);
  assert.ok(node, selector);
  node.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init }));
}

async function frames(dom) {
  await new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      if (dom.window.document.documentElement.hasAttribute("data-nav-go")) resolve();
      else if (Date.now() - start > 2000) reject(new Error("data-nav-go was not set"));
      else setTimeout(tick, 0);
    };
    tick();
  });
}

test("a fresh home stamp arms from-home on a subpage and the first frame releases it", async () => {
  const dom = arrivalWindow("http://localhost/about");
  dom.window.sessionStorage.setItem("snicol-nav", `h.${Date.now()}`);
  dom.window.eval(themeBootstrapScript);
  assert.equal(dom.window.document.documentElement.getAttribute("data-nav-dir"), "from-home");
  assert.equal(dom.window.sessionStorage.getItem("snicol-nav"), null);
  assert.equal(dom.window.document.documentElement.hasAttribute("data-nav-go"), false);
  await frames(dom);
  assert.equal(dom.window.document.documentElement.hasAttribute("data-nav-go"), true);
  dom.window.close();
});

test("arrival bails for reduced motion, a stale stamp, the same side, and an unmarked page", () => {
  for (const [url, stamp, reduce] of [
    ["http://localhost/about", `h.${Date.now()}`, true],
    ["http://localhost/about", `h.${Date.now() - 9000}`, false],
    ["http://localhost/", `h.${Date.now()}`, false],
    ["http://localhost/about", `s.${Date.now()}`, false],
    ["http://localhost/", `x.${Date.now()}`, false],
    ["http://localhost/resume", `s.${Date.now()}`, false],
  ]) {
    const dom = arrivalWindow(url);
    dom.window.__reduce = reduce;
    dom.window.sessionStorage.setItem("snicol-nav", stamp);
    dom.window.eval(themeBootstrapScript);
    assert.equal(dom.window.document.documentElement.hasAttribute("data-nav-dir"), false, `${url} ${stamp} reduce=${reduce}`);
    assert.equal(dom.window.sessionStorage.getItem("snicol-nav"), null, "the stamp is still consumed");
    dom.window.close();
  }
  const home = arrivalWindow("http://localhost/");
  home.window.sessionStorage.setItem("snicol-nav", `s.${Date.now()}`);
  home.window.eval(themeBootstrapScript);
  assert.equal(home.window.document.documentElement.getAttribute("data-nav-dir"), "to-home");
  home.window.close();
});

test("a tap stamps where it happened, including the corner Back anchor before hydration", () => {
  const home = arrivalWindow(
    "http://localhost/",
    `<!doctype html><html><body><a class="directory-card" href="/about">About</a></body></html>`,
  );
  home.window.eval(themeBootstrapScript);
  click(home, "a.directory-card");
  assert.match(home.window.sessionStorage.getItem("snicol-nav") ?? "", /^h\.\d+$/);
  home.window.close();

  const sub = arrivalWindow(
    "http://localhost/about",
    `<!doctype html><html><body>
      <button class="site-shell-back" type="button"><svg><path></path></svg></button>
      <a class="to-back" href="/"><svg><path></path></svg></a>
      <a class="to-top" href="#top">Top</a>
      <a href="/resume">Resume</a>
    </body></html>`,
  );
  sub.window.eval(themeBootstrapScript);
  click(sub, ".to-back svg");
  assert.match(sub.window.sessionStorage.getItem("snicol-nav") ?? "", /^s\.\d+$/, "corner Back stamps s before any page handler");
  click(sub, ".to-top");
  assert.match(sub.window.sessionStorage.getItem("snicol-nav") ?? "", /^s\.\d+$/, "same-path top link does not rewrite the stamp");
  click(sub, "a[href='/resume']", { metaKey: true });
  assert.match(sub.window.sessionStorage.getItem("snicol-nav") ?? "", /^s\.\d+$/, "a modified click does not stamp");
  click(sub, ".site-shell-back svg");
  assert.match(sub.window.sessionStorage.getItem("snicol-nav") ?? "", /^s\.\d+$/);
  sub.window.close();

  const cms = arrivalWindow(
    "http://localhost/cms",
    `<!doctype html><html><body><a href="/about">About</a></body></html>`,
  );
  cms.window.eval(themeBootstrapScript);
  click(cms, "a");
  assert.match(cms.window.sessionStorage.getItem("snicol-nav") ?? "", /^x\.\d+$/);
  cms.window.close();
});

test("pageshow restores a stamped back, and prerender arrival waits for activation", () => {
  const dom = arrivalWindow("http://localhost/");
  dom.window.eval(themeBootstrapScript);
  dom.window.sessionStorage.setItem("snicol-nav", `s.${Date.now()}`);
  const quiet = new dom.window.Event("pageshow");
  Object.defineProperty(quiet, "persisted", { value: false });
  dom.window.dispatchEvent(quiet);
  assert.equal(dom.window.document.documentElement.hasAttribute("data-nav-dir"), false);
  assert.match(dom.window.sessionStorage.getItem("snicol-nav") ?? "", /^s\./);
  const persisted = new dom.window.Event("pageshow");
  Object.defineProperty(persisted, "persisted", { value: true });
  dom.window.dispatchEvent(persisted);
  assert.equal(dom.window.document.documentElement.getAttribute("data-nav-dir"), "to-home");
  assert.equal(dom.window.sessionStorage.getItem("snicol-nav"), null);
  dom.window.close();

  const prerender = arrivalWindow("http://localhost/about");
  Object.defineProperty(prerender.window.document, "prerendering", { configurable: true, value: true });
  prerender.window.sessionStorage.setItem("snicol-nav", `h.${Date.now()}`);
  prerender.window.eval(themeBootstrapScript);
  assert.equal(prerender.window.document.documentElement.hasAttribute("data-nav-dir"), false);
  assert.match(prerender.window.sessionStorage.getItem("snicol-nav") ?? "", /^h\./);
  prerender.window.document.dispatchEvent(new prerender.window.Event("prerenderingchange"));
  assert.equal(prerender.window.document.documentElement.getAttribute("data-nav-dir"), "from-home");
  assert.equal(prerender.window.sessionStorage.getItem("snicol-nav"), null);
  prerender.window.close();
});

test("popstate drops a same-document stamp and does not undo an arrival that already ran", () => {
  const sub = arrivalWindow(
    "http://localhost/design/motion",
    `<!doctype html><html><body><button class="site-shell-back" type="button">Back</button></body></html>`,
  );
  sub.window.eval(themeBootstrapScript);
  click(sub, ".site-shell-back");
  assert.match(sub.window.sessionStorage.getItem("snicol-nav") ?? "", /^s\.\d+$/);
  sub.window.dispatchEvent(new sub.window.Event("popstate"));
  assert.equal(sub.window.sessionStorage.getItem("snicol-nav"), null, "a same-document Back forgets the stamp");
  assert.equal(sub.window.document.documentElement.hasAttribute("data-nav-dir"), false);
  sub.window.close();

  const home = arrivalWindow("http://localhost/");
  home.window.sessionStorage.setItem("snicol-nav", `s.${Date.now()}`);
  home.window.eval(themeBootstrapScript);
  assert.equal(home.window.document.documentElement.getAttribute("data-nav-dir"), "to-home");
  home.window.dispatchEvent(new home.window.Event("popstate"));
  assert.equal(home.window.document.documentElement.getAttribute("data-nav-dir"), "to-home", "popstate after arrive leaves the glide armed");
  assert.equal(home.window.sessionStorage.getItem("snicol-nav"), null);
  home.window.close();
});
