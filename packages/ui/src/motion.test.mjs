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
  assert.deepEqual(properties, ["transform", "opacity"]);

  assert.match(motionCss, /\.snicol-lift:hover,\s*\.snicol-lift:focus-visible\s*\{[^}]*transform:\s*translateY\(-4px\);/s);
  assert.match(motionCss, /\.snicol-press:active\s*\{[^}]*transform:\s*scale\(0\.97\);/);
  assert.match(motionCss, /transition-duration:\s*var\(--snicol-duration-spring\);/);
  assert.match(motionCss, /transition-timing-function:\s*var\(--snicol-ease-spring\);/);

  const reduced = motionCss.slice(motionCss.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(reduced, /transform:\s*none;/);
  assert.match(reduced, /transition-property:\s*opacity;/);
  assert.match(reduced, /transition-duration:\s*var\(--snicol-motion-duration-fast\);/);
  assert.match(reduced, /\.snicol-lift:hover/);
  assert.match(reduced, /\.snicol-lift:focus-visible/);
  assert.match(reduced, /\.snicol-press:active/);
  assert.match(reduced, /\.snicol-boop\[data-booped="true"\]/);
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

test("home and portfolio do not apply the motion helpers yet", async () => {
  const root = new URL("../../../", import.meta.url);
  for (const app of ["apps/home/src", "apps/portfolio/src"]) {
    const files = await sourceFiles(fileURLToPath(new URL(app, root)));
    for (const file of files) {
      const source = await readFile(file, "utf8");
      assert.doesNotMatch(source, /snicol-lift|snicol-press|snicol-boop|useBoop|use-boop/, file);
    }
  }
});
