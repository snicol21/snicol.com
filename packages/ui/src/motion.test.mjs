import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const stylesDir = new URL("./styles/", import.meta.url);
const styleFiles = (await readdir(stylesDir)).filter((name) => name.endsWith(".css"));
const styleSources = await Promise.all(
  styleFiles.map(async (name) => [name, await readFile(new URL(name, stylesDir), "utf8")]),
);
const combined = styleSources.map(([, source]) => source).join("\n");
const motionCss = styleSources.find(([name]) => name === "motion.css")?.[1] ?? "";
const themeCss = styleSources.find(([name]) => name === "theme.css")?.[1] ?? "";

function mediaBefore(source, index) {
  const start = source.lastIndexOf("@media", index);
  if (start < 0) return "";
  return source.slice(start, source.indexOf("{", start));
}

test("motion tokens, hover queries, and reduced motion keep transforms out", () => {
  const blocks = combined.match(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/g) ?? [];
  assert.equal(blocks.length, 3, "shell reduce rules, the nav line, and the back to top reveal");
  assert.match(themeCss, /@import\s+"\.\/motion\.css";/);
  assert.doesNotMatch(motionCss, /transition-property:[^;]*(?:width|height|margin|padding|box-shadow)/);

  const liftHover = motionCss.indexOf(".snicol-lift:hover {");
  assert.ok(liftHover > 0);
  const liftMedia = mediaBefore(motionCss, liftHover);
  assert.match(liftMedia, /hover:\s*hover/);
  assert.match(liftMedia, /pointer:\s*fine/);
  assert.match(liftMedia, /prefers-reduced-motion:\s*no-preference/);
  assert.match(motionCss.slice(liftHover, motionCss.indexOf("}", liftHover)), /translateY\(-1px\)/);
  assert.doesNotMatch(motionCss.slice(liftHover, motionCss.indexOf("}", liftHover)), /animation:|box-shadow|translateY\(-2px\)/);
  assert.match(motionCss, /\.snicol-lift:active\s*\{[^}]*transform:\s*translateY\(0\);/);
  assert.match(motionCss, /\.snicol-press:active\s*\{[^}]*transform:\s*scale\(0\.96\);/);
  assert.match(motionCss, /\.snicol-bar:active\s*\{[^}]*transform:\s*scale\(0\.94\);/);
  assert.doesNotMatch(motionCss, /ease-out-pop|snicol-lift-in|0 12px 32px/);
  assert.match(motionCss, /var\(--snicol-duration-press\)/);
  assert.match(motionCss, /var\(--snicol-duration-enter\)/);
  assert.match(motionCss, /var\(--snicol-duration-exit\)/);
  assert.match(motionCss, /var\(--snicol-duration-color-enter\)/);
  assert.match(motionCss, /var\(--snicol-duration-color-exit\)/);
  assert.match(motionCss, /transition-duration:\s*var\(--snicol-duration-spring\);/);
  assert.match(motionCss, /transition-timing-function:\s*var\(--snicol-ease-spring\);/);

  const preferenceAt = motionCss.indexOf("@media (prefers-reduced-motion: no-preference)");
  const hoverAt = motionCss.indexOf("@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  assert.ok(preferenceAt > 0);
  assert.ok(hoverAt > preferenceAt);
  const beforePreference = motionCss.slice(0, preferenceAt);
  assert.doesNotMatch(beforePreference, /translateY\(-1px\)|translateY\(-2px\)|scale\(0\.96\)|scale\(0\.94\)/);

  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /transform:\s*none;/);
  assert.match(reduced, /transition:\s*none;/);
  assert.match(reduced, /animation:\s*none;/);
  assert.doesNotMatch(reduced, /translateY\(-1px\)|translateY\(-2px\)|scale\(0\.96\)|scale\(0\.94\)/);
  assert.match(reduced, /html\[data-theme="dark"\] \.site-shell-theme-icon\[data-icon="sun"\]/);
  assert.match(reduced, /html\[data-theme="dark"\] \.site-shell-theme-icon\[data-icon="moon"\]/);
  assert.match(motionCss, /html\[data-theme="dark"\] \.site-shell-theme-icon\[data-icon="moon"\]/);
  assert.match(motionCss, /@media \(prefers-color-scheme: dark\)/);
  assert.doesNotMatch(motionCss, /html,\s*body,\s*\.site-shell-bar\s*\{[^}]*transition-property:/s);

  const linkRules = motionCss.slice(motionCss.indexOf(".snicol-link {"), motionCss.indexOf("a.snicol-card:focus-visible"));
  assert.doesNotMatch(motionCss, /(^|[^a-z-])\.snicol-card:hover/);
  assert.doesNotMatch(motionCss, /snicol-card:focus-within/);
  assert.match(motionCss, /a\.snicol-card:hover,\s*button\.snicol-card:hover/);
  assert.match(motionCss, /a\.snicol-card:focus-visible,\s*button\.snicol-card:focus-visible/);
  const cardHover = motionCss.slice(motionCss.indexOf("a.snicol-card:hover"));
  assert.doesNotMatch(cardHover.slice(0, cardHover.indexOf("}")), /box-shadow/);
  assert.doesNotMatch(linkRules, /transform/);
  assert.match(linkRules, /var\(--snicol-duration-color-exit\)/);

  const rowHover = motionCss.indexOf(".snicol-row:hover");
  assert.ok(rowHover > 0);
  const rowMedia = mediaBefore(motionCss, rowHover);
  assert.match(rowMedia, /hover:\s*hover/);
  assert.match(rowMedia, /pointer:\s*fine/);
  assert.doesNotMatch(rowMedia, /prefers-reduced-motion/);
  const rowRule = motionCss.slice(rowHover, motionCss.indexOf("}", rowHover));
  assert.match(rowRule, /background-color:\s*var\(--muted\);/);
  assert.match(rowRule, /var\(--snicol-duration-color-enter\)/);
  assert.doesNotMatch(rowRule, /transform|box-shadow/);
  const rowBase = motionCss.slice(motionCss.indexOf(".snicol-row {"), motionCss.indexOf("}", motionCss.indexOf(".snicol-row {")));
  assert.match(rowBase, /var\(--snicol-duration-color-exit\)/);
  assert.match(rowBase, /var\(--snicol-ease-out\)/);
  assert.doesNotMatch(rowBase, /transform|box-shadow/);
});

test("home and portfolio cards lift 2px, press to 0.97, and fade a shadow layer", () => {
  const hoverAt = motionCss.indexOf(".snicol-card-lift:hover {");
  assert.ok(hoverAt > 0);
  const hoverMedia = mediaBefore(motionCss, hoverAt);
  assert.match(hoverMedia, /hover:\s*hover/);
  assert.match(hoverMedia, /pointer:\s*fine/);
  assert.match(hoverMedia, /prefers-reduced-motion:\s*no-preference/);
  assert.match(motionCss.slice(hoverAt, motionCss.indexOf("}", hoverAt)), /translateY\(-2px\)/);

  const pressAt = motionCss.indexOf(".snicol-card-lift.snicol-press:active {");
  assert.ok(pressAt > 0);
  const pressMedia = mediaBefore(motionCss, pressAt);
  assert.match(pressMedia, /prefers-reduced-motion:\s*no-preference/);
  assert.doesNotMatch(pressMedia, /hover:\s*hover/);
  assert.match(motionCss.slice(pressAt, motionCss.indexOf("}", pressAt)), /scale\(0\.97\)/);

  const shadowAt = motionCss.indexOf(".directory-card::after,");
  const shadowRule = motionCss.slice(shadowAt, motionCss.indexOf("}", shadowAt));
  assert.match(shadowRule, /transition-property:\s*opacity;/);
  assert.match(shadowRule, /box-shadow:\s*var\(--shadow-raised\);/);
  assert.doesNotMatch(shadowRule, /width|height|margin|box-shadow:\s*0/);

  const coarseAt = motionCss.indexOf("a.snicol-card-lift.snicol-press:active");
  assert.ok(coarseAt > 0);
  assert.match(mediaBefore(motionCss, coarseAt), /pointer:\s*coarse/);
  assert.match(motionCss.slice(coarseAt, motionCss.indexOf("}", coarseAt)), /transform:\s*none;/);
  const childAt = motionCss.indexOf(".directory-card.snicol-card-lift:active > *");
  assert.match(motionCss.slice(childAt, motionCss.indexOf("}", childAt)), /scale\(0\.97\)/);

  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.directory-card::after[\s\S]*transition-duration:\s*var\(--snicol-motion-duration-fast\);/);
});

test("the pending cue uses tokens and no raw duration or color", () => {
  const pendingCss = [motionCss, styleSources.find(([name]) => name === "post-row.css")?.[1] ?? "", styleSources.find(([name]) => name === "site-shell.css")?.[1] ?? ""].join("\n");
  assert.match(motionCss, /\.site-shell-route\[data-pending\]::before[\s\S]*?\{[^}]*opacity:\s*1;/);
  assert.match(motionCss, /\.site-shell-route\[data-pending\]::after[\s\S]*?\{[^}]*transform:\s*scaleX\(1\);/);
  assert.match(motionCss, /background:\s*var\(--muted\);/);
  assert.match(motionCss, /background:\s*var\(--snicol-brand-copper\);/);
  assert.match(motionCss, /transition-duration:\s*var\(--snicol-motion-duration-normal\);/);
  assert.match(motionCss, /transition-timing-function:\s*var\(--snicol-ease-out\);/);
  assert.match(pendingCss, /\.post-row\[data-pending\] \.post-title/);
  assert.match(pendingCss, /\.work-card\[data-pending\]/);
  assert.match(pendingCss, /\.catalog-row\[data-pending\] \.catalog-row-title/);
  const pendingRules = pendingCss
    .split("}")
    .filter((block) => block.includes("data-pending") || block.includes("site-shell-route::") || block.includes("site-shell-wordmark::"));
  for (const block of pendingRules) {
    assert.doesNotMatch(block, /#[0-9a-fA-F]{3,8}/, block);
    assert.doesNotMatch(block, /\d+ms/, block);
  }
  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /\.site-shell-route::before,\s*\.site-shell-route::after[\s\S]*transition:\s*none;/);
  assert.match(reduced, /\.post-row\[data-pending\] \.post-row-arrow\s*\{[^}]*transform:\s*none;/);
});

test("home and work cards have no copper ack, and the top progress line uses the spec values", () => {
  assert.doesNotMatch(motionCss, /\.work-card\[data-(?:ack="true"|pending)\][^{]*\{[^}]*border-color:\s*var\(--snicol-brand-copper\)/);
  assert.doesNotMatch(motionCss, /\.work-card\[data-ack="true"\] h2|\.work-card\[data-pending\] h2/);
  assert.doesNotMatch(motionCss, /\.directory-card\[data-(?:ack="true"|pending)\][^{]*\{[^}]*border-color:\s*var\(--snicol-brand-copper\)/);
  assert.doesNotMatch(motionCss, /\.directory-card-title/);
  assert.doesNotMatch(motionCss, /a\.work-card\.snicol-lift\[data-(?:ack="true"|pending)\]:hover/);
  assert.match(
    motionCss,
    /\.work-card\[data-pending\],\s*\.directory-card\[data-pending\]\s*\{\s*color:\s*var\(--card-foreground\);/,
  );
  assert.match(
    motionCss,
    /\.catalog-row\[data-ack="true"\],\s*\.catalog-row\[data-pending\]\s*\{[^}]*border-color:\s*var\(--snicol-brand-copper\)/,
  );
  assert.match(motionCss, /\.catalog-row\[data-ack="true"\] \.catalog-row-title[\s\S]*color:\s*var\(--snicol-brand-copper\)/);
  assert.match(motionCss, /\.post-row\[data-ack="true"\] \.post-title\s*\{[^}]*color:\s*var\(--snicol-brand-copper\)/);
  assert.match(motionCss, /\.directory-card\[data-ack="true"\][\s\S]*scale\(0\.985\)/);
  assert.match(motionCss, /\.work-card\[data-ack="true"\][\s\S]*translateY\(0\) scale\(0\.96\)/);

  const line = motionCss.slice(motionCss.indexOf('html:has([data-ack="true"])::before'));
  assert.ok(line.length > 0);
  assert.match(line, /position:\s*fixed;/);
  assert.match(line, /top:\s*0;/);
  assert.match(line, /height:\s*3px;/);
  assert.match(line, /z-index:\s*40;/);
  assert.match(line, /pointer-events:\s*none;/);
  assert.match(line, /background:\s*var\(--snicol-brand-copper\);/);
  assert.match(line, /transform-origin:\s*0 50%;/);
  assert.match(line, /transform:\s*scaleX\(0\.3\);/);
  assert.match(line, /color-mix\(in srgb, var\(--snicol-brand-copper\) 62%, black\)/);
  assert.match(line, /animation:\s*snicol-nav-line 6s cubic-bezier\(0\.1, 0\.6, 0\.3, 1\) forwards;/);
  assert.match(line, /@keyframes snicol-nav-line\s*\{\s*to\s*\{\s*transform:\s*scaleX\(0\.9\);\s*\}\s*\}/);
  const reducedLine = line.slice(line.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reducedLine, /animation:\s*none;/);
  assert.match(reducedLine, /transform:\s*scaleX\(0\.6\);/);
  const forcedLine = line.slice(line.lastIndexOf("@media (forced-colors: active)"));
  assert.match(forcedLine, /background:\s*Highlight !important;/);
  assert.match(forcedLine, /forced-color-adjust:\s*none;/);
  const forcedCards = motionCss.slice(motionCss.indexOf("@media (forced-colors: active)"), line.indexOf("@media (forced-colors: active)") + motionCss.indexOf('html:has([data-ack="true"])::before'));
  assert.match(forcedCards, /\.post-row\[data-ack="true"\]/);
  assert.match(forcedCards, /\.catalog-row\[data-ack="true"\]/);
  assert.doesNotMatch(forcedCards, /work-card|directory-card/);
});

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? sourceFiles(path) : [path];
    }),
  );
  return nested.flat().filter((path) => /\.(?:css|[cm]?[jt]sx?)$/.test(path));
}

test("apps use the shared motion classes and do not redefine them", async () => {
  const root = new URL("../../../", import.meta.url);
  const read = (path) => readFile(new URL(path, root), "utf8");
  const project = await read("apps/portfolio/src/app/page.tsx");
  assert.match(project, /work-card snicol-lift snicol-press/);
  const catalog = await read("apps/design/src/components/catalog-list.tsx");
  assert.match(catalog, /catalog-row snicol-row/);
  assert.doesNotMatch(catalog, /snicol-lift|snicol-card/);
  const resume = await read("apps/home/src/app/resume/page.tsx");
  assert.match(resume, /snicol-link/);
  const portfolio = await read("apps/portfolio/src/app/[slug]/page.tsx");
  assert.match(portfolio, /snicol-link/);
  const home = await read("apps/home/src/app/page.tsx");
  assert.doesNotMatch(home, /snicol-lift|snicol-card/);

  for (const app of ["apps/home/src", "apps/portfolio/src", "apps/design/src"]) {
    const files = await sourceFiles(fileURLToPath(new URL(app, root)));
    for (const file of files) {
      if (!file.endsWith(".css")) continue;
      const source = await readFile(file, "utf8");
      assert.doesNotMatch(source, /snicol-lift|snicol-press|snicol-boop|snicol-card|@keyframes|translateY\(/, file);
    }
  }
});
