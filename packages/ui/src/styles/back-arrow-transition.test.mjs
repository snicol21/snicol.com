// Row 189 static pins. Drop into packages/ui/src/styles/ (node --test) or fold into site-shell.test.tsx.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const css = readFileSync(new URL("./site-shell.css", import.meta.url), "utf8");
const motion = readFileSync(new URL("./motion.css", import.meta.url), "utf8");
const tokens = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

function block(source, opener) {
  const start = source.indexOf(opener);
  assert.notEqual(start, -1, `missing ${opener}`);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`unbalanced ${opener}`);
}

test("names exist only where motion is allowed, and theme switches drop them", () => {
  const names = block(css, "@media (prefers-reduced-motion: no-preference) {\n  .site-shell-back");
  assert.match(names, /\.site-shell-back\s*\{\s*view-transition-name:\s*site-back;/);
  assert.match(names, /\.site-shell-wordmark\s*\{\s*view-transition-name:\s*site-wordmark;/);
  assert.match(names, /\.site-shell-nav\s*\{\s*view-transition-name:\s*site-nav;/);
  assert.doesNotMatch(css.replace(names, ""), /view-transition-name:\s*site-(back|wordmark|nav)/);
  assert.match(css, /html\[data-theme-switch\] \.site-shell-back,\s*html\[data-theme-switch\] \.site-shell-wordmark,\s*html\[data-theme-switch\] \.site-shell-nav\s*\{\s*view-transition-name:\s*none;/);
});

test("the glide uses the enter token and ease-out, and the back arrow never travels", () => {
  assert.match(css, /::view-transition-group\(site-back\)\s*\{\s*animation-duration:\s*0s;/);
  assert.match(css, /::view-transition-group\(site-wordmark\),\s*::view-transition-group\(site-nav\)\s*\{\s*animation-duration:\s*var\(--snicol-duration-enter\);\s*animation-timing-function:\s*var\(--snicol-ease-out\);/);
  assert.match(css, /::view-transition-old\(site-back\):only-child\s*\{\s*animation:\s*snicol-back-out var\(--snicol-duration-enter\) var\(--snicol-ease-out\) both;/);
  assert.match(css, /::view-transition-new\(site-back\):only-child\s*\{\s*animation:\s*snicol-back-in var\(--snicol-duration-enter\) var\(--snicol-ease-out\) both;/);
  assert.doesNotMatch(css, /:not\(:only-child\)/, "Chromium drops a whole rule that uses :not() on a view transition pseudo");
});

test("shell keyframes animate opacity and transform only", () => {
  for (const name of ["snicol-back-in", "snicol-back-out"]) {
    const frames = block(css, `@keyframes ${name}`);
    const props = [...frames.matchAll(/^\s+([a-z-]+):/gm)].map((m) => m[1]);
    assert.deepEqual([...new Set(props)].sort(), ["opacity", "transform"], name);
  }
  assert.doesNotMatch(css, /transition:[^;]*\b(width|margin|padding|gap)\b[^;]*;[^}]*site-shell-(back|brand|wordmark)/);
});

test("the opt-in stays where it was and tokens and motion files stay free of it", () => {
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*@view-transition \{\s*navigation: auto;\s*\}/);
  assert.doesNotMatch(tokens, /@view-transition|site-back|site-wordmark|site-nav/);
  assert.doesNotMatch(motion, /@view-transition/);
  assert.match(motion, /::view-transition-group\(\*\),\s*::view-transition-old\(\*\),\s*::view-transition-new\(\*\)\s*\{[^}]*animation:\s*none;/);
});

test("no client-side navigation crosses the Home boundary", async () => {
  const { readdirSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const hits = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(tsx?|jsx?)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
        const source = readFileSync(path, "utf8");
        if (/<Link[^>]*href=["'`]\/["'`]/.test(source) || /router\.(push|replace)\(\s*["'`]\/["'`]/.test(source)) hits.push(path);
      }
    }
  };
  walk(fileURLToPath(new URL("../../../../apps/", import.meta.url)));
  assert.deepEqual(hits, [], "a next/link or router call to / swaps the shell in place; use a plain <a> so the view transition runs");
});
