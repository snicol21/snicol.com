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

test("shared stylesheet owns the faces and apps do not load fonts themselves", async () => {
  const themeCss = await readFile("packages/ui/src/styles/theme.css", "utf8");
  const fontsCss = await readFile("packages/ui/src/styles/fonts.css", "utf8");
  assert.match(themeCss, /@import\s+"\.\/fonts\.css";/);
  assert.match(fontsCss, /@import\s+"@fontsource-variable\/ibm-plex-sans\/wght\.css";/);
  assert.match(fontsCss, /@import\s+"@fontsource-variable\/bricolage-grotesque\/wght\.css";/);
  assert.match(fontsCss, /@import\s+"@fontsource-variable\/caveat\/wght\.css";/);
  assert.match(fontsCss, /@import\s+"@fontsource\/ibm-plex-mono\/latin-400\.css";/);
  assert.match(fontsCss, /@import\s+"@fontsource\/ibm-plex-mono\/latin-600\.css";/);
  assert.doesNotMatch(fontsCss, /newsreader|fonts\.googleapis|fonts\.gstatic/i);

  const homeStyles = await readFile("apps/home/src/app/globals.css", "utf8");
  const homePage = await readFile("apps/home/src/app/page.tsx", "utf8");
  const resumePage = await readFile("apps/home/src/app/resume/page.tsx", "utf8");
  const portfolioStyles = await readFile("apps/portfolio/src/app/globals.css", "utf8");
  const designStyles = await readFile("apps/design/src/app/globals.css", "utf8");
  const tokenCss = await readFile("packages/ui/src/styles/tokens.css", "utf8");
  assert.match(homeStyles, /\.hero h1 \{[^}]*font-size:\s*var\(--snicol-text-5xl\)/);
  assert.match(
    homeStyles,
    /@media \(max-width:\s*640px\) \{[\s\S]*\.hero h1 \{[^}]*font-size:\s*var\(--snicol-text-4xl\)/,
  );
  assert.match(homePage, /className="font-hand home-aside"/);
  assert.match(homeStyles, /\.home-aside\s*\{[^}]*color:\s*var\(--foreground\);/);
  assert.match(homeStyles, /\.home-aside\s*\{[^}]*font-size:\s*var\(--snicol-text-2xl\);/);
  assert.match(resumePage, /<SitePageHeader[\s\S]*breadcrumb=\{crumbTrail\(routeCrumb\("\/resume", "current"\)\)\}/);
  assert.match(resumePage, /label=\{pageHeaderLabel\("\/resume"\)\}/);
  assert.doesNotMatch(homeStyles, /background:\s*white/);
  assert.match(tokenCss, /@media screen\s*\{/);
  assert.match(portfolioStyles, /h1 \{[^}]*font-size:\s*var\(--snicol-text-5xl\)/);
  assert.match(
    portfolioStyles,
    /@media \(max-width:\s*640px\) \{[\s\S]*h1 \{[^}]*font-size:\s*var\(--snicol-text-4xl\)/,
  );
  assert.doesNotMatch(portfolioStyles, /font-family:\s*var\(--font-display\)/);
  assert.match(designStyles, /\.preview-eyebrow\s*\{[^}]*color:\s*var\(--muted-foreground\);/);
  assert.match(designStyles, /\.preview-eyebrow\s*\{[^}]*font-family:\s*var\(--font-sans\);/);
  assert.match(designStyles, /\.preview-eyebrow\s*\{[^}]*font-size:\s*var\(--snicol-text-xs\);/);
  assert.match(designStyles, /\.preview-eyebrow\s*\{[^}]*letter-spacing:\s*var\(--snicol-letter-spacing-wide\);/);
  const designPage = await readFile("apps/design/src/app/page.tsx", "utf8");
  assert.match(designPage, /<SitePageHeader[\s\S]*breadcrumb=\{crumbTrail\(routeCrumb\("\/design", "current"\)\)\}/);
  assert.match(designPage, /label=\{pageHeaderLabel\("\/design"\)\}/);
  assert.match(designPage, /titleId="catalog-title"/);
  assert.doesNotMatch(designStyles, /#catalog-title\s*\{[^}]*white-space:\s*nowrap/);
  assert.doesNotMatch(designStyles, /#catalog-title\s*\{[^}]*font-size:\s*clamp/);

  for (const appRoot of appRoots) {
    const files = await sourceFiles(appRoot);
    for (const file of files) {
      const source = await readFile(file, "utf8");
      assert.doesNotMatch(source, /@fontsource|fonts\.css|Newsreader|Bricolage|Caveat|IBM Plex/, `${file} loads or names a face`);
      assert.doesNotMatch(source, /\.eyebrow\b/, `${file} keeps a local eyebrow style`);
    }
  }
});

test("the design palette and accessibility list stay inside the shared page gutter", async () => {
  const designStyles = await readFile("apps/design/src/app/globals.css", "utf8");
  const shellCss = await readFile("packages/ui/src/styles/site-shell.css", "utf8");
  const designPage = await readFile("apps/design/src/app/page.tsx", "utf8");
  assert.match(shellCss, /\.site-frame\s*\{[^}]*--site-frame-pad:\s*var\(--snicol-space-6\);/);
  assert.match(
    shellCss,
    /\.site-frame\s*\{[^}]*padding-inline:\s*max\(var\(--site-frame-pad\), env\(safe-area-inset-left, 0px\)\) max\(var\(--site-frame-pad\), env\(safe-area-inset-right, 0px\)\);/,
  );
  const narrow = shellCss.slice(shellCss.indexOf("@media (max-width: 50rem)"));
  assert.match(narrow, /\.site-frame\s*\{[^}]*--site-frame-pad:\s*var\(--snicol-space-4\);/);
  assert.match(designPage, /<TokenPalette \/>/);
  assert.match(designPage, /className="a11y-list"/);
  assert.doesNotMatch(designStyles, /100vw/);
  assert.doesNotMatch(designStyles, /\.swatch-grid\s*\{[^}]*(?:margin-inline:\s*-|padding-inline:\s*0)/);
  assert.doesNotMatch(designStyles, /\.a11y-list\s*\{[^}]*margin-inline:\s*-/);
  assert.match(designStyles, /\.frame-inner\s*\{[^}]*padding:\s*0 0 72px;/);
});

test("home keeps shared styles and contains no raw theme colors", async () => {
  const appRoot = "apps/home/src";
  const files = await sourceFiles(appRoot);
  const globalStyles = await readFile(join(appRoot, "app/globals.css"), "utf8");
  assert.ok(globalStyles.includes('@import "@snicol/ui/styles.css";'), "home omits shared styles");

  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert.doesNotMatch(source, colorLiteral, `${file} contains a raw color literal`);
    assert.doesNotMatch(source, rawColorUtility, `${file} contains a raw Tailwind color utility`);
  }
});
