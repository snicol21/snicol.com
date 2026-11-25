import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const source = await readFile(new URL("./payload-admin.css", import.meta.url), "utf8");

function withoutComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function layerBlock(css) {
  const start = css.indexOf("@layer payload {");
  assert.notEqual(start, -1, "@layer payload is missing");
  let depth = 0;
  for (let index = css.indexOf("{", start); index < css.length; index += 1) {
    const char = css[index];
    if (char === "{") depth += 1;
    if (char === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(start, index + 1);
    }
  }
  throw new Error("@layer payload block does not close");
}

function rootBlock(layer) {
  const start = layer.indexOf(":root {");
  assert.notEqual(start, -1, ":root block is missing");
  let depth = 0;
  for (let index = layer.indexOf("{", start); index < layer.length; index += 1) {
    const char = layer[index];
    if (char === "{") depth += 1;
    if (char === "}") {
      depth -= 1;
      if (depth === 0) return layer.slice(start, index + 1);
    }
  }
  throw new Error(":root block does not close");
}

function declarations(block) {
  const body = block.slice(block.indexOf("{") + 1, block.lastIndexOf("}"));
  const entries = new Map();
  for (const line of body.split("\n")) {
    const match = line.match(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/);
    if (!match) continue;
    entries.set(match[1], match[2].trim());
  }
  return entries;
}

function classSelectors(css) {
  const names = [];
  const withoutStrings = css.replace(/"(?:\\.|[^"])*"|'(?:\\.|[^'])*'/g, "");
  const pattern = /\.(-?[_a-zA-Z][\w-]*)/g;
  for (const match of withoutStrings.matchAll(pattern)) {
    names.push(match[1]);
  }
  return names;
}

const css = withoutComments(source);
const layer = layerBlock(css);
const root = rootBlock(layer);
const vars = declarations(root);

test("the admin root stays at the browser default so rem tokens match the site", () => {
  assert.match(css, /html:root\s*\{\s*font-size:\s*100%;\s*\}/);
});

test("payload admin imports the shared font, token, and wordmark styles", () => {
  assert.match(css, /@import\s+"\.\/fonts\.css";/);
  assert.match(css, /@import\s+"\.\/tokens\.css";/);
  assert.match(css, /@import\s+"\.\/site-shell\.css";/);
  assert.match(css, /@import\s+"\.\/motion\.css";/);
});

test("cms content starts below the scene and keeps the blog gap above the footer", () => {
  assert.match(
    css,
    /\.snicol-cms-shell \.site-shell-main \{\s*padding-top:\s*calc\(var\(--snicol-scene-height\) - var\(--snicol-bar-height\) \+ var\(--snicol-space-4\)\);\s*padding-bottom:\s*var\(--snicol-space-8\);\s*\}/,
  );
  assert.match(
    css,
    /@media \(max-width: 40rem\) \{\s*\.snicol-cms-shell \.site-shell-main \{\s*padding-bottom:\s*var\(--snicol-space-6\);\s*\}/,
  );
  assert.match(
    css,
    /\.snicol-cms-shell \.snicol-cms-document \[class~="template-default"\] \{\s*min-height:\s*0;\s*\}/,
  );
  assert.doesNotMatch(css, /:nth-child\(/);
});

test("payload variables live only in the payload layer on :root", () => {
  const declaration = /(?<![\w-])--(?:theme-|font-body|font-serif|font-mono|style-radius-|accessibility-)[a-z0-9-]*\s*:/;
  const outside = css.replace(layer, "");
  assert.doesNotMatch(outside, declaration);
  const layerWithoutRoot = layer.replace(root, "");
  assert.doesNotMatch(layerWithoutRoot, declaration);
});

test("class selectors are the cms components or the site shell, never Payload chrome", () => {
  const payloadChrome = ["nav", "btn", "card", "app-header", "template-default", "doc-controls", "radio-group"];
  const names = classSelectors(css);
  assert.ok(names.length > 0);
  for (const name of names) {
    const allowed =
      name.startsWith("snicol-cms-") ||
      name.startsWith("site-shell-") ||
      name === "site-shell" ||
      name === "site-frame" ||
      name === "site-footer";
    assert.equal(allowed, true, `.${name}`);
    assert.equal(payloadChrome.includes(name), false, `.${name}`);
  }
});

test("theme variables point at the site tokens", () => {
  const expected = new Map([
    ["--font-body", "var(--snicol-font-text)"],
    ["--font-serif", "var(--snicol-font-text)"],
    ["--font-mono", "var(--snicol-font-mono)"],
    ["--theme-bg", "var(--background)"],
    ["--theme-text", "var(--foreground)"],
    ["--theme-input-bg", "var(--background)"],
    ["--theme-overlay", "color-mix(in srgb, var(--background) 72%, transparent)"],
    ["--theme-border-color", "var(--border)"],
    ["--theme-elevation-0", "var(--background)"],
    ["--theme-elevation-50", "var(--card)"],
    ["--theme-elevation-100", "var(--secondary)"],
    ["--theme-elevation-150", "var(--border)"],
    ["--theme-elevation-200", "color-mix(in srgb, var(--foreground) 18%, var(--background))"],
    ["--theme-elevation-250", "color-mix(in srgb, var(--foreground) 24%, var(--background))"],
    ["--theme-elevation-300", "color-mix(in srgb, var(--foreground) 32%, var(--background))"],
    ["--theme-elevation-350", "color-mix(in srgb, var(--foreground) 40%, var(--background))"],
    ["--theme-elevation-400", "var(--muted-foreground)"],
    ["--theme-elevation-450", "var(--muted-foreground)"],
    ["--theme-elevation-500", "var(--muted-foreground)"],
    ["--theme-elevation-550", "color-mix(in srgb, var(--foreground) 62%, var(--background))"],
    ["--theme-elevation-600", "color-mix(in srgb, var(--foreground) 70%, var(--background))"],
    ["--theme-elevation-650", "color-mix(in srgb, var(--foreground) 76%, var(--background))"],
    ["--theme-elevation-700", "color-mix(in srgb, var(--foreground) 82%, var(--background))"],
    ["--theme-elevation-750", "color-mix(in srgb, var(--foreground) 88%, var(--background))"],
    ["--theme-elevation-800", "var(--foreground)"],
    ["--theme-elevation-850", "var(--foreground)"],
    ["--theme-elevation-900", "var(--foreground)"],
    ["--theme-elevation-950", "var(--foreground)"],
    ["--theme-elevation-1000", "var(--foreground)"],
    ["--style-radius-s", "var(--snicol-radius-md)"],
    ["--style-radius-m", "0.75rem"],
    ["--style-radius-l", "var(--snicol-radius-lg)"],
    ["--accessibility-outline", "2px solid var(--ring)"],
    ["--accessibility-outline-offset", "3px"],
  ]);

  const steps = [50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 950];
  const families = [
    ["success", "--status-positive"],
    ["warning", "--status-caution"],
    ["error", "--status-negative"],
  ];
  for (const [name, token] of families) {
    for (const step of steps) {
      let value = "var(--foreground)";
      if (step === 50 || step === 100) value = `color-mix(in srgb, var(${token}) 8%, var(--background))`;
      else if (step === 150 || step === 200 || step === 250) value = `color-mix(in srgb, var(${token}) 30%, var(--background))`;
      else if (step >= 300 && step <= 450) value = `color-mix(in srgb, var(${token}) 60%, var(--background))`;
      else if (step === 500 || step === 550 || step === 600) value = `var(${token})`;
      expected.set(`--theme-${name}-${step}`, value);
    }
  }

  for (const [name, value] of expected) {
    assert.equal(vars.get(name), value, name);
  }
});

test("payload internals are only these attribute selectors", () => {
  const used = [...new Set([...css.matchAll(/\[class~="([^"]+)"\]/g)].map((match) => match[1]))].sort();
  const allowed = [
    "ContentEditable__root",
    "LexicalEditorTheme__paragraph",
    "btn",
    "btn--icon-only",
    "btn--style-icon-label",
    "btn--style-none",
    "btn--style-pill",
    "btn--style-primary",
    "btn--style-secondary",
    "btn--style-subtle",
    "btn--style-tab",
    "card",
    "checkbox",
    "code-editor",
    "collection-list__list-selection",
    "collection-list__list-selection-actions",
    "confirmation-modal__content",
    "confirmation-modal__wrapper",
    "doc-controls",
    "doc-controls__content",
    "doc-controls__controls",
    "doc-controls__divider",
    "doc-controls__label",
    "doc-controls__meta",
    "doc-controls__value",
    "doc-controls__wrapper",
    "drawer__content",
    "drawer__header__close",
    "field-label",
    "fixed-toolbar",
    "inline-toolbar-popup",
    "inline-toolbar-popup__group",
    "payload-richtext-code-block",
    "payload-settings",
    "payload-toast-item",
    "popup__content",
    "rs__control",
    "search-bar",
    "search-filter__input",
    "slash-menu-popup",
    "sort-column",
    "sort-column__label",
    "table",
    "template-default",
    "toolbar-popup__button",
    "toolbar-popup__dropdown",
  ];
  assert.deepEqual(used, allowed);
});

test("payload 3.94.1 is the pinned admin version", async () => {
  const contentPackage = JSON.parse(
    await readFile(new URL("../../../../apps/content/package.json", import.meta.url), "utf8"),
  );
  assert.equal(contentPackage.dependencies.payload, "3.94.1");
  assert.equal(contentPackage.dependencies["@payloadcms/ui"], "3.94.1");
  assert.equal(contentPackage.dependencies["@payloadcms/next"], "3.94.1");
});

test("every payload attribute selector sits under the shell or the portal root", () => {
  const scopes = [".snicol-cms-shell", ".snicol-cms-portal"];
  for (const match of css.matchAll(/\[class~="[^"]+"\]/g)) {
    let start = match.index;
    while (start > 0 && css[start - 1] !== "{" && css[start - 1] !== "}" && css[start - 1] !== ",") start -= 1;
    let end = match.index;
    while (end < css.length && css[end] !== "{" && css[end] !== ",") end += 1;
    const selector = css.slice(start, end);
    const scoped = scopes.some((scope) => selector.includes(scope));
    assert.equal(scoped, true, selector.trim());
  }
});
