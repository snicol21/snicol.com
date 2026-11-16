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

test("motion utilities share one reduced-motion block and animate transform", () => {
  const blocks = combined.match(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/g) ?? [];
  assert.equal(blocks.length, 1, "packages/ui styles should contain one prefers-reduced-motion block");
  assert.match(themeCss, /@import\s+"\.\/motion\.css";/);

  const properties = [...motionCss.matchAll(/transition-property:\s*([^;]+);/g)].map((match) => match[1].trim());
  assert.deepEqual(properties, [
    "transform",
    "transform, background-color, color, border-color",
    "color, text-decoration-color",
    "transform, opacity",
    "background-color, color, border-color",
    "opacity",
  ]);
  assert.doesNotMatch(motionCss, /transition-property:[^;]*(?:width|height|margin|padding|box-shadow)/);

  assert.match(
    motionCss,
    /\.snicol-lift:hover,\s*\.snicol-lift:focus-visible,\s*\.snicol-lift:focus-within\s*\{[^}]*transform:\s*translateY\(-2px\);/s,
  );
  assert.match(motionCss, /\.snicol-press:active\s*\{[^}]*transform:\s*scale\(0\.97\);/);
  assert.match(motionCss, /\.snicol-card:hover,\s*\.snicol-card:focus-within\s*\{[^}]*box-shadow:/s);
  assert.match(motionCss, /color-mix\(in srgb, var\(--brand\)/);
  const linkRules = motionCss.slice(motionCss.indexOf(".snicol-link {"), motionCss.indexOf(".site-shell-theme-icon"));
  assert.doesNotMatch(linkRules, /transform/);
  assert.match(motionCss, /transition-duration:\s*var\(--snicol-duration-spring\);/);
  assert.match(motionCss, /transition-timing-function:\s*var\(--snicol-ease-spring\);/);
  assert.match(motionCss, /\.snicol-link\s*\{[^}]*transition-duration:\s*var\(--snicol-motion-duration-fast\);/s);

  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /transform:\s*none;/);
  assert.match(reduced, /transition-property:\s*opacity;/);
  assert.match(reduced, /transition-duration:\s*var\(--snicol-motion-duration-fast\);/);
  assert.match(reduced, /\.snicol-lift:hover/);
  assert.match(reduced, /\.snicol-lift:focus-visible/);
  assert.match(reduced, /\.snicol-lift:focus-within/);
  assert.match(reduced, /\.snicol-press:active/);
  assert.match(reduced, /\.snicol-boop\[data-booped="true"\]/);
  assert.match(motionCss, /html\[data-theme="dark"\] \.site-shell-theme-icon\[data-icon="moon"\]/);
  assert.match(motionCss, /@media \(prefers-color-scheme: dark\)/);
  assert.match(reduced, /html\[data-theme="dark"\] \.site-shell-theme-icon\[data-icon="sun"\]/);
  assert.match(reduced, /html\[data-theme="dark"\] \.site-shell-theme-icon\[data-icon="moon"\]/);
  assert.match(reduced, /transition:\s*none;/);
  assert.match(reduced, /animation:\s*none;/);
  assert.match(
    motionCss,
    /html,\s*body,\s*\.site-shell-bar\s*\{[^}]*transition-duration:\s*var\(--snicol-motion-duration-fast\);/s,
  );
  assert.match(reduced, /html,\s*body,\s*\.site-shell-bar[\s\S]*transition:\s*none;/);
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
  assert.match(catalog, /catalog-row snicol-lift snicol-card/);
  const resume = await read("apps/home/src/app/resume/page.tsx");
  assert.match(resume, /snicol-link/);
  const portfolio = await read("apps/portfolio/src/app/page.tsx");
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
