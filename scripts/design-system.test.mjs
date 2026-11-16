import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

const appRoots = ["apps/home/src", "apps/portfolio/src", "apps/design/src"];
const colorLiteral = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklab|oklch|color)\s*\(/i;
const rawColorUtility =
  /\b(?:bg|text|border|ring|outline|fill|stroke)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/i;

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

test("apps import shared styles and contain no raw color declarations", async () => {
  for (const appRoot of appRoots) {
    const files = await sourceFiles(appRoot);
    const globalStyles = await readFile(join(appRoot, "app/globals.css"), "utf8");
    const layout = await readFile(join(appRoot, "app/layout.tsx"), "utf8");
    assert.ok(globalStyles.includes('@import "tailwindcss";'), `${appRoot} omits Tailwind`);
    assert.ok(
      layout.includes('import "@snicol/ui/styles.css";') ||
        globalStyles.includes('@import "@snicol/ui/styles.css";'),
      `${appRoot} omits shared styles`,
    );

    for (const file of files) {
      const source = await readFile(file, "utf8");
      assert.doesNotMatch(source, colorLiteral, `${file} contains a raw color literal`);
      assert.doesNotMatch(source, rawColorUtility, `${file} contains a raw Tailwind color utility`);
      assert.doesNotMatch(source, /color-scheme\s*:/, `${file} sets color-scheme outside @snicol/ui`);
    }
  }
});

test("home imports shared fonts and contains no raw theme colors", async () => {
  const appRoot = "apps/home/src";
  const files = await sourceFiles(appRoot);
  const globalStyles = await readFile(join(appRoot, "app/globals.css"), "utf8");
  assert.ok(globalStyles.includes('@import "@snicol/ui/fonts.css";'), "home omits shared fonts");

  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert.doesNotMatch(source, colorLiteral, `${file} contains a raw color literal`);
    assert.doesNotMatch(source, rawColorUtility, `${file} contains a raw Tailwind color utility`);
  }
});
