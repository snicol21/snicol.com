// Row 192 static pins. The browser proof is scripts/back-arrow-transition-proof.mjs.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const css = readFileSync(new URL("./site-shell.css", import.meta.url), "utf8");
const motion = readFileSync(new URL("./motion.css", import.meta.url), "utf8");
const tokens = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const theme = readFileSync(new URL("../theme.ts", import.meta.url), "utf8");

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

function cssFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "dist") continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) cssFiles(path, out);
    else if (entry.name.endsWith(".css")) out.push(path);
  }
  return out;
}

test("shell view-transition names for the bar controls are gone", () => {
  const root = fileURLToPath(new URL("../../../..", import.meta.url));
  const name = /view-transition-name:\s*site-(?:back|wordmark|nav)\b/;
  const pseudo = /::view-transition-(?:group|old|new|image)\(site-(?:back|wordmark|nav)\)/;
  const hits = [];
  for (const path of cssFiles(root)) {
    const source = readFileSync(path, "utf8");
    if (name.test(source) || pseudo.test(source)) hits.push(path);
  }
  assert.deepEqual(hits, []);
  assert.match(css, /::view-transition-old\(root\)/);
  assert.match(css, /::view-transition-new\(root\)/);
  assert.match(css, /@keyframes snicol-page-out/);
  assert.match(css, /@keyframes snicol-page-in/);
});

test("arrival keyframes animate transform and opacity only, and stay paused until the first frame", () => {
  for (const name of ["snicol-glide-in", "snicol-glide-out", "snicol-back-in", "snicol-back-out"]) {
    const frames = block(css, `@keyframes ${name}`);
    const props = [...frames.matchAll(/^\s+([a-z-]+):/gm)].map((match) => match[1]);
    assert.ok(props.length > 0, name);
    assert.deepEqual([...new Set(props.filter((prop) => prop !== "from" && prop !== "to"))].sort(), [...new Set(props)].filter((prop) => ["opacity", "transform"].includes(prop)).sort(), name);
    for (const prop of new Set(props)) {
      assert.ok(prop === "opacity" || prop === "transform", `${name} animates ${prop}`);
    }
  }
  assert.doesNotMatch(css, /will-change/);
  const motionQuery = block(css, "@media (prefers-reduced-motion: no-preference) {\n  /* Home to a subpage:");
  assert.match(motionQuery, /html\[data-nav-dir="from-home"\]/);
  assert.match(motionQuery, /html\[data-nav-dir="to-home"\]/);
  assert.match(motionQuery, /animation-play-state:\s*var\(--snicol-nav-play, paused\)/);
  assert.match(motionQuery, /snicol-glide-in var\(--snicol-duration-enter\) var\(--snicol-ease-out\) backwards/);
  assert.match(motionQuery, /snicol-glide-out var\(--snicol-duration-enter\) var\(--snicol-ease-out\) backwards/);
  assert.match(css, /html\[data-nav-go\]\s*\{\s*--snicol-nav-play:\s*running;\s*\}/);
  assert.doesNotMatch(css.replace(motionQuery, ""), /animation:\s*snicol-(?:glide-in|glide-out|back-in|back-out)/);
});

test("the head script stamps a tap and arrives on the next document", () => {
  const arrival = theme.slice(theme.indexOf("export const navArrivalScript"));
  for (const token of ["snicol-nav", "data-nav-dir", "pageshow", "popstate", "prerenderingchange", "prefers-reduced-motion", ".to-back", ".site-shell-back"]) {
    assert.match(arrival, new RegExp(token.replaceAll(".", "\\.")));
  }
  assert.equal(arrival.split("setTimeout").length - 1, 1, "the only timer is the cleanup");
  assert.match(arrival, /setTimeout\(function\(\)\{[^}]+\},s\+400\)/);
  assert.match(arrival, /addEventListener\(\\"popstate\\",function\(\)\{try\{S\.removeItem\(k\)\}catch\(x\)\{\}\}\)/);
  assert.match(arrival, /s=600/);
  assert.match(theme, /export const themeBootstrapScript = `\$\{themeBootstrap\}\$\{navArrivalScript\}`/);
});

test("the opt-in stays where it was and tokens and motion files stay free of it", () => {
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*@view-transition \{\s*navigation: auto;\s*\}/);
  assert.match(
    css,
    /::view-transition-group\(site-shell\),\s*::view-transition-old\(site-shell\),\s*::view-transition-new\(site-shell\)\s*\{\s*animation-duration:\s*0s;\s*animation-delay:\s*0s;\s*\}/,
  );
  assert.doesNotMatch(tokens, /@view-transition|site-back|site-wordmark|site-nav/);
  assert.doesNotMatch(motion, /@view-transition|site-back|site-wordmark|site-nav/);
  assert.match(motion, /::view-transition-group\(\*\),\s*::view-transition-old\(\*\),\s*::view-transition-new\(\*\)\s*\{[^}]*animation:\s*none;/);
});

test("no client-side navigation crosses the Home boundary", async () => {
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
