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

test("the collections offset says why the heading moves", () => {
  assert.match(
    source,
    /\/\* Payload's collections widget pads 6px past the title\. \*\/\s*\/\* The page header clears the intro margin, so the cards need this gap under the description\. \*\/\s*\.snicol-cms-shell \[class~="collections"\] \{\s*margin-inline: -6px;\s*margin-top: var\(--snicol-space-6\);\s*\}/,
  );
  assert.doesNotMatch(source, /@media \(max-width: 500px\) \{\s*\.snicol-cms-shell \[class~="collections"\]/);
});

test("a selected phone list keeps the pager intact and the selection bar after it", () => {
  assert.doesNotMatch(css, /\[class~="page-controls"\] \{\s*display:\s*contents;/);
  assert.doesNotMatch(css, /\[class~="collection-list__list-selection"\]:has\(\[class~="list-selection"\]\) \{\s*position:\s*sticky;[\s\S]*?order:\s*1;/);
  assert.match(
    css,
    /\.snicol-cms-shell \[class~="collection-list"\]:has\(\[class~="list-selection"\]\) \[class~="page-controls"\] \{\s*display:\s*flex;\s*flex-wrap:\s*nowrap;/,
  );
});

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
    /\.snicol-cms-shell \.site-shell-main \{\s*padding-bottom:\s*var\(--snicol-space-8\);\s*\}/,
  );
  assert.match(
    css,
    /\.snicol-cms-shell \.site-shell-main:not\(:has\(\[data-snicol-page-header\]\)\) \{\s*padding-top:\s*calc\(var\(--snicol-scene-height\) - var\(--snicol-bar-height\) \+ var\(--snicol-space-4\)\);\s*\}/,
  );
  assert.match(
    css,
    /\.snicol-cms-shell \.site-shell-main:has\(\[data-snicol-page-header\]\) \{\s*padding-top:\s*0;\s*\}/,
  );
  assert.match(
    css,
    /@media \(max-width: 40rem\) \{\s*\.snicol-cms-shell \.site-shell-main \{\s*padding-bottom:\s*var\(--snicol-space-6\);\s*\}/,
  );
  assert.match(
    css,
    /\.snicol-cms-shell \.snicol-cms-document \[class~="template-default"\] \{\s*min-height:\s*0;\s*\}/,
  );
  assert.match(
    css,
    /\.snicol-cms-shell \.snicol-cms-document \[class~="template-default"\],\s*\.snicol-cms-shell \.snicol-cms-document \[class~="template-default__wrap"\] \{\s*background-color:\s*transparent;\s*\}/,
  );
  assert.match(css, /\.snicol-cms-shell \.snicol-cms-document \{\s*--gutter-h:\s*0px;\s*\}/);
  assert.doesNotMatch(css, /gutter--left|gutter--right/);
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
    "app-header",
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
    "card__click",
    "cell-_select",
    "checkbox",
    "checkbox-input",
    "code-editor",
    "collection-list",
    "collection-list__list-selection",
    "collection-list__list-selection-actions",
    "collection-list__wrap",
    "collections",
    "confirmation-modal__content",
    "confirmation-modal__wrapper",
    "doc-controls",
    "doc-controls__content",
    "doc-controls__controls",
    "doc-controls__controls-wrapper",
    "doc-controls__divider",
    "doc-controls__label",
    "doc-controls__meta",
    "doc-controls__value",
    "doc-controls__wrapper",
    "doc-header",
    "doc-header__after-header",
    "doc-header__title",
    "document-fields",
    "document-fields__edit",
    "document-fields__sidebar-fields",
    "drawer__content",
    "drawer__content-children",
    "drawer__header__close",
    "field-description",
    "field-description--margin-bottom",
    "field-label",
    "field-type",
    "fixed-toolbar",
    "inline-toolbar-popup",
    "inline-toolbar-popup__group",
    "list-drawer__header-close",
    "list-selection",
    "list-selection__actions",
    "list-selection__button",
    "page-controls",
    "page-controls__page-info",
    "paginator",
    "payload-richtext-code-block",
    "payload-settings",
    "payload-toast-container",
    "payload-toast-item",
    "payload__modal-container",
    "per-page",
    "popup__content",
    "render-fields",
    "rs__control",
    "search-bar",
    "search-filter__input",
    "slash-menu-popup",
    "sort-column",
    "sort-column__button",
    "sort-column__label",
    "table",
    "template-default",
    "template-default__wrap",
    "toolbar-popup__button",
    "toolbar-popup__dropdown",
    "toolbar-popup__dropdown-items",
    "where-builder",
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

const portalSurfaces = [
  "payload__modal-container",
  "popup__content",
  "payload-toast-container",
  "toolbar-popup__dropdown-items",
];

function selectorAt(cssText, index) {
  let start = index;
  while (start > 0 && cssText[start - 1] !== "{" && cssText[start - 1] !== "}" && cssText[start - 1] !== ",") {
    start -= 1;
  }
  let end = index;
  while (end < cssText.length && cssText[end] !== "{" && cssText[end] !== ",") end += 1;
  return cssText.slice(start, end);
}

test("shell rules stay on the shell and every portal rule names its surface", () => {
  assert.doesNotMatch(css, /:is\(\.snicol-cms-shell\s*,\s*\.snicol-cms-portal\)/);
  for (const match of css.matchAll(/\[class~="[^"]+"\]/g)) {
    const selector = selectorAt(css, match.index);
    if (selector.includes(".snicol-cms-portal")) {
      const named = portalSurfaces.some((surface) => selector.includes(`[class~="${surface}"]`));
      assert.equal(named, true, selector.trim());
    } else {
      assert.equal(selector.includes(".snicol-cms-shell"), true, selector.trim());
    }
  }
});

function parseElements(html) {
  const roots = [];
  const stack = [];
  const pattern = /<\/?([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g;
  for (const match of html.matchAll(pattern)) {
    if (match[3] != null) continue;
    const tag = match[1].toLowerCase();
    const raw = match[2] ?? "";
    const closing = match[0].startsWith("</");
    if (closing) {
      while (stack.length > 0 && stack.pop().tag !== tag) {
        /* skip mismatched closers */
      }
      continue;
    }
    const classes = raw.match(/class="([^"]*)"/)?.[1].split(/\s+/).filter(Boolean) ?? [];
    const id = raw.match(/id="([^"]*)"/)?.[1] ?? "";
    const node = { tag, classes, id, children: [] };
    const parent = stack.at(-1);
    if (parent) parent.children.push(node);
    else roots.push(node);
    if (!match[0].endsWith("/>")) stack.push(node);
  }
  return roots;
}

function matchesSimple(node, simple) {
  const token = simple.match(/^([a-zA-Z][\w-]*)/)?.[1];
  if (token && node.tag !== token.toLowerCase()) return false;
  const rest = token ? simple.slice(token.length) : simple;
  if (rest.length === 0 && token) return true;
  for (const part of rest.matchAll(/\.(-?[_a-zA-Z][\w-]*)|\[class~="([^"]+)"\]|\[id="([^"]+)"\]/g)) {
    if (part[1] && !node.classes.includes(part[1])) return false;
    if (part[2] && !node.classes.includes(part[2])) return false;
    if (part[3] && node.id !== part[3]) return false;
  }
  return true;
}

function matchesSelector(node, selector, ancestors) {
  const parts = selector.trim().split(/\s+/);
  const last = parts.at(-1);
  if (!matchesSimple(node, last)) return false;
  let cursor = ancestors.length - 1;
  for (let index = parts.length - 2; index >= 0; index -= 1) {
    while (cursor >= 0 && !matchesSimple(ancestors[cursor], parts[index])) cursor -= 1;
    if (cursor < 0) return false;
    cursor -= 1;
  }
  return true;
}

function query(nodes, selector) {
  const found = [];
  const walk = (node, ancestors) => {
    if (matchesSelector(node, selector, ancestors)) found.push(node);
    for (const child of node.children) walk(child, [...ancestors, node]);
  };
  for (const node of nodes) walk(node, []);
  return found;
}

const renderedCms = `
  <div class="snicol-cms-shell">
    <div class="site-frame">
      <div class="snicol-cms-document">
        <div>
          <div class="template-default__nav-toggler-wrapper" id="nav-toggler"></div>
          <div class="template-default">
            <div class="template-default__wrap">
              <header class="app-header"><button type="button">Menu</button></header>
              <div class="list-header"><header>Posts</header></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
`;

test("the app header hide matches the document wrapper, not a DOM depth", () => {
  const hide = css.match(
    /\.snicol-cms-shell \.snicol-cms-document \[class~="app-header"\],\s*\.snicol-cms-shell \.snicol-cms-document \[id="nav-toggler"\] \{\s*display:\s*none;\s*\}/,
  );
  assert.ok(hide, "header hide is not anchored on .snicol-cms-document");
  assert.doesNotMatch(css, /div:last-child > header:first-child/);
  const tree = parseElements(renderedCms);
  const [headerSelector, togglerSelector] = hide[0].split("{")[0].split(",");
  const headers = query(tree, headerSelector);
  assert.equal(headers.length, 1);
  assert.equal(headers[0].classes.includes("app-header"), true);
  assert.equal(query(tree, togglerSelector).length, 1);
  const withoutDocument = parseElements(renderedCms.replace('class="snicol-cms-document"', 'class="other"'));
  assert.equal(query(withoutDocument, headerSelector).length, 0);
  assert.equal(query(withoutDocument, togglerSelector).length, 0);
});

test("list controls can grow and phone rows stack from the selection cell", () => {
  assert.match(
    css,
    /\.snicol-cms-shell \[class~="search-bar"\],\s*\.snicol-cms-portal \[class~="payload__modal-container"\] \[class~="search-bar"\] \{\s*box-sizing:\s*border-box;\s*min-height:\s*2\.5rem;\s*\}/,
  );
  assert.doesNotMatch(css, /\[class~="search-bar"\][\s\S]{0,180}max-height:\s*2\.5rem/);
  assert.match(
    css,
    /\[class~="sort-column__button"\] \{\s*box-sizing:\s*border-box;\s*display:\s*inline-flex;[\s\S]*?min-width:\s*44px;\s*min-height:\s*44px;/,
  );
  assert.doesNotMatch(css, /\[class~="sort-column__label"\]\s*\{[^}]*flex:\s*1 1 100%/);
  assert.match(css, /@media \(max-width: 640px\) \{[\s\S]*\[class~="cell-_select"\] \+ td/);
  assert.match(css, /@media \(max-width: 1024px\) \{[\s\S]*\[class~="collection-list"\] \[class~="table"\]/);
  assert.doesNotMatch(css, /:nth-child\(/);
  assert.doesNotMatch(css, /:nth-of-type\(/);
});

test("the permissions intro keeps the measure and a dark unchecked box uses the muted text token", () => {
  assert.match(
    css,
    /\.snicol-cms-api-key-permissions > \.snicol-cms-api-key-permission-note \{\s*max-width:\s*var\(--snicol-measure\);\s*\}/,
  );
  assert.match(
    css,
    /html\[data-theme="dark"\] \.snicol-cms-shell \.snicol-cms-api-key-permission-label input:not\(:checked\) \{\s*appearance:\s*none;\s*box-sizing:\s*border-box;\s*border:\s*1px solid var\(--muted-foreground\);\s*border-radius:\s*var\(--snicol-radius-sm\);\s*background:\s*var\(--background\);\s*\}/,
  );
  assert.doesNotMatch(
    css,
    /html\[data-theme="light"\][^{]*snicol-cms-api-key-permission-label input/,
  );
});

test("a phone save bar drops the scroll fade and pads with the space tokens", () => {
  assert.match(
    css,
    /@media \(max-width: 40rem\) \{\s*\.snicol-cms-shell \[class~="doc-controls__controls"\]::after \{\s*content:\s*none;\s*\}\s*\.snicol-cms-shell \[class~="doc-controls__content"\] \{\s*padding-bottom:\s*var\(--snicol-space-2\);\s*\}\s*\.snicol-cms-shell \[class~="doc-controls__controls-wrapper"\] \{\s*box-sizing:\s*border-box;\s*height:\s*auto;\s*align-items:\s*center;\s*padding-top:\s*var\(--snicol-space-2\);\s*padding-bottom:\s*var\(--snicol-space-2\);\s*\}/,
  );
});

test("a section divider has space-8 above the line and space-8 below it", () => {
  assert.match(
    css,
    /\.snicol-cms-shell \[class~="render-fields"\] > \[class~="field-type"\]:has\(\+ \.snicol-cms-api-key-revoke-field\),\s*\.snicol-cms-shell \[class~="render-fields"\] > \[class~="field-type"\]:has\(\+ \.snicol-cms-api-key-pending\),\s*\.snicol-cms-shell \[class~="render-fields"\] > \[class~="field-type"\]:has\(\+ \.snicol-cms-api-key-shown\) \{\s*margin-bottom:\s*var\(--snicol-space-8\);\s*\}/,
  );
  assert.match(
    css,
    /\.snicol-cms-shell \[class~="render-fields"\] > \.snicol-cms-api-key-revoke-field,\s*\.snicol-cms-shell \[class~="render-fields"\] > \.snicol-cms-api-key-shown,\s*\.snicol-cms-shell \[class~="render-fields"\] > \.snicol-cms-api-key-pending \{\s*border-top:\s*1px solid var\(--border\);\s*padding-top:\s*var\(--snicol-space-8\);\s*\}/,
  );
  assert.match(
    css,
    /@media \(max-width: 1024px\) \{\s*\.snicol-cms-shell \[class~="document-fields__sidebar-fields"\] \{\s*margin-top:\s*var\(--snicol-space-8\);\s*border-top:\s*1px solid var\(--border\);\s*\}/,
  );
  assert.match(
    css,
    /\.snicol-cms-api-key-revoke-field \{\s*display:\s*grid;\s*gap:\s*var\(--snicol-space-2\);\s*max-width:\s*100%;\s*margin-bottom:\s*var\(--snicol-space-4\);\s*\}/,
  );
  assert.match(
    css,
    /\.snicol-cms-shell \[class~="render-fields"\] > \.snicol-cms-api-key-revoke-field \+ \.snicol-cms-api-key-shown \{\s*border-top:\s*0;\s*padding-top:\s*0;\s*\}/,
  );
  assert.match(
    css,
    /\.snicol-cms-shell \.snicol-cms-document:has\(\.snicol-cms-api-key-revoke-field\) \[data-snicol-page-header\] h1 \{\s*scroll-margin-top:\s*var\(--snicol-bar-height\);\s*\}/,
  );
  assert.doesNotMatch(css, /@media \(max-width: 430px\) \{[^}]*scroll-margin-top:\s*var\(--snicol-bar-height\)/);
  assert.match(
    css,
    /@media \(max-width: 600px\) \{\s*\.snicol-cms-shell \.snicol-cms-api-key-revoke-field,\s*\.snicol-cms-shell \.snicol-cms-api-key-shown \{\s*scroll-margin-bottom:\s*calc\(12rem \+ env\(safe-area-inset-bottom, 0px\)\);\s*\}\s*\.snicol-cms-shell \.snicol-cms-api-key-shown \{\s*margin-bottom:\s*calc\(12rem \+ env\(safe-area-inset-bottom, 0px\)\);\s*\}/,
  );
  assert.match(
    css,
    /@media \(min-width: 601px\) \{\s*html:has\(\[data-sonner-toast\]\) \.snicol-cms-api-key-value \{\s*max-width:\s*calc\(100% - 24rem\);\s*\}/,
  );
});
