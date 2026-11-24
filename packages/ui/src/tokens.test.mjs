import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { ModuleKind, ScriptTarget, transpileModule } = require("typescript");
const source = await readFile(new URL("./tokens.ts", import.meta.url), "utf8");
const compiled = transpileModule(source, {
  compilerOptions: {
    module: ModuleKind.ESNext,
    target: ScriptTarget.ES2022,
  },
}).outputText;
const { snicolTheme } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
const tokenCss = await readFile(new URL("./styles/tokens.css", import.meta.url), "utf8");
const themeCss = await readFile(new URL("./styles/theme.css", import.meta.url), "utf8");

const expectedKeys = {
  colors: {
    light: [
      "background",
      "foreground",
      "card",
      "cardForeground",
      "popover",
      "popoverForeground",
      "primary",
      "primaryForeground",
      "secondary",
      "secondaryForeground",
      "muted",
      "mutedForeground",
      "accent",
      "accentForeground",
      "destructive",
      "destructiveForeground",
      "border",
      "input",
      "ring",
      "brand",
      "brandForeground",
      "brandPop",
      "brandPopForeground",
      "brandDeep",
      "brandSun",
      "statusPositive",
      "statusCaution",
      "statusNegative",
      "pageLight",
    ],
    dark: [
      "background",
      "foreground",
      "card",
      "cardForeground",
      "popover",
      "popoverForeground",
      "primary",
      "primaryForeground",
      "secondary",
      "secondaryForeground",
      "muted",
      "mutedForeground",
      "accent",
      "accentForeground",
      "destructive",
      "destructiveForeground",
      "border",
      "input",
      "ring",
      "brand",
      "brandForeground",
      "brandPop",
      "brandPopForeground",
      "brandDeep",
      "brandSun",
      "statusPositive",
      "statusCaution",
      "statusNegative",
      "pageLight",
    ],
  },
  typography: {
    families: ["text", "display", "hand", "mono"],
    sizes: ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl", "5xl"],
    weights: ["regular", "medium", "semibold", "bold"],
    lineHeights: ["tight", "normal", "relaxed"],
    letterSpacing: ["tight", "normal", "wide"],
  },
  spacing: ["0", "1", "2", "3", "4", "6", "8", "12", "16", "unit"],
  radii: ["none", "sm", "md", "lg", "pill"],
  shadows: ["subtle", "raised", "glow"],
  motion: {
    durations: ["instant", "fast", "normal", "slow", "spring", "press", "enter", "exit", "colorEnter", "colorExit"],
    easings: ["standard", "spring", "out", "outPop"],
  },
};

function keys(value) {
  return Object.keys(value);
}

function kebabCase(value) {
  return value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function motionDurationProperty(name) {
  if (name === "spring") return "--snicol-duration-spring";
  if (name === "press") return "--snicol-duration-press";
  if (name === "enter") return "--snicol-duration-enter";
  if (name === "exit") return "--snicol-duration-exit";
  if (name === "colorEnter") return "--snicol-duration-color-enter";
  if (name === "colorExit") return "--snicol-duration-color-exit";
  return `--snicol-motion-duration-${name}`;
}

function motionEasingProperty(name) {
  if (name === "spring") return "--snicol-ease-spring";
  if (name === "out") return "--snicol-ease-out";
  if (name === "outPop") return "--snicol-ease-out-pop";
  return `--snicol-motion-easing-${name}`;
}

function assertCssValue(css, property, value) {
  assert.ok(css.includes(`${property}: ${value};`), `Missing ${property}: ${value}`);
}

function luminance(hex) {
  const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrastRatio(first, second) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

test("snicolTheme exposes the complete semantic key contract", () => {
  assert.deepEqual(keys(snicolTheme.colors), ["light", "dark"]);
  for (const scheme of ["light", "dark"]) {
    assert.deepEqual(keys(snicolTheme.colors[scheme]), expectedKeys.colors[scheme]);
  }
  for (const [group, expected] of Object.entries(expectedKeys.typography)) {
    assert.deepEqual(keys(snicolTheme.typography[group]), expected, `typography.${group}`);
  }
  for (const group of ["spacing", "radii", "shadows"]) {
    assert.deepEqual(keys(snicolTheme[group]), expectedKeys[group], group);
  }
  for (const [group, expected] of Object.entries(expectedKeys.motion)) {
    assert.deepEqual(keys(snicolTheme.motion[group]), expected, `motion.${group}`);
  }
});

const textOnSurface = [
  ["foreground", "background"],
  ["mutedForeground", "background"],
  ["brand", "background"],
  ["brandPop", "background"],
  ["brandDeep", "background"],
  ["brandSun", "background"],
  ["cardForeground", "card"],
  ["popoverForeground", "popover"],
  ["secondaryForeground", "secondary"],
  ["accentForeground", "accent"],
  ["statusPositive", "background"],
  ["statusCaution", "background"],
  ["statusNegative", "background"],
];

const textOnBrand = [
  ["brandForeground", "brand"],
  ["primaryForeground", "primary"],
  ["brandPopForeground", "brandPop"],
  ["destructiveForeground", "destructive"],
];

const cssAliases = {
  primary: "brand",
  primaryForeground: "brandForeground",
  ring: "brand",
};

test("text and focus colors meet WCAG AA contrast thresholds", (t) => {
  for (const scheme of ["light", "dark"]) {
    const colors = snicolTheme.colors[scheme];
    assert.equal(colors.primary, colors.brand, `${scheme}.primary must match brand`);
    assert.equal(colors.primaryForeground, colors.brandForeground, `${scheme}.primaryForeground must match brand foreground`);
    assert.equal(colors.ring, colors.brand, `${scheme}.ring must match brand`);

    for (const [text, surface] of [...textOnSurface, ...textOnBrand]) {
      const ratio = contrastRatio(colors[text], colors[surface]);
      t.diagnostic(`${scheme} ${text} on ${surface} ${ratio.toFixed(2)}:1`);
      assert.ok(ratio >= 4.5, `${scheme} ${text} on ${surface} is ${ratio.toFixed(2)}:1`);
    }

    const ringRatio = contrastRatio(colors.ring, colors.background);
    t.diagnostic(`${scheme} ring on background ${ringRatio.toFixed(2)}:1`);
    assert.ok(ringRatio >= 3, `${scheme} ring on background is ${ringRatio.toFixed(2)}:1`);
  }
});

test("semantic values match CSS variables and Tailwind v4 theme aliases", () => {
  assert.match(themeCss, /@theme inline\s*\{/);
  assert.match(themeCss, /:focus-visible\s*\{\s*outline:\s*2px solid var\(--ring\);/);
  assert.match(themeCss, /html\s*\{\s*background:\s*var\(--background\);\s*\}/);
  assert.match(
    themeCss,
    /body\s*\{\s*background:\s*var\(--background\);\s*color:\s*var\(--foreground\);\s*font-family:\s*var\(--font-sans\);\s*\}/,
  );
  assert.match(themeCss, /h1,\s*h2,\s*h3\s*\{\s*font-family:\s*var\(--font-display\);\s*\}/);
  assert.match(themeCss, /\.section-label\s*\{[^}]*color:\s*var\(--brand-pop\);/);
  assert.match(themeCss, /\.section-label\s*\{[^}]*font-size:\s*var\(--snicol-text-sm\);/);
  assert.match(themeCss, /\.section-label\s*\{[^}]*letter-spacing:\s*var\(--snicol-letter-spacing-wide\);/);
  assert.match(themeCss, /\.section-label\s*\{[^}]*text-transform:\s*uppercase;/);
  assert.match(themeCss, /\.font-hand\s*\{\s*font-family:\s*var\(--font-hand\);\s*\}/);
  assert.match(tokenCss, /--font-sans:\s*var\(--snicol-font-text\);/);
  assert.match(tokenCss, /--font-display:\s*var\(--snicol-font-display\);/);
  assert.match(tokenCss, /--font-hand:\s*var\(--snicol-font-hand\);/);
  assert.match(tokenCss, /--font-mono:\s*var\(--snicol-font-mono\);/);
  assert.equal(snicolTheme.typography.measure, "65ch");
  assertCssValue(tokenCss, "--snicol-measure", "65ch");
  assert.doesNotMatch(source, /Newsreader/);
  assert.doesNotMatch(tokenCss, /Newsreader/);
  assert.match(themeCss, /@utility duration-\*\s*\{\s*transition-duration:\s*--value\(--duration-\*\);\s*\}/);

  for (const scheme of ["light", "dark"]) {
    for (const [role, value] of Object.entries(snicolTheme.colors[scheme])) {
      const property = `--${kebabCase(role)}`;
      const alias = cssAliases[role];
      if (alias) {
        assert.equal(value, snicolTheme.colors[scheme][alias]);
        assertCssValue(tokenCss, property, `var(--${kebabCase(alias)})`);
      } else {
        assertCssValue(tokenCss, property, value);
      }
      if (scheme === "light") {
        assert.ok(
          themeCss.includes(`--color-${kebabCase(role)}: var(${property});`),
          `Missing Tailwind mapping for ${property}`,
        );
      }
    }
  }

  for (const [family, value] of Object.entries(snicolTheme.typography.families)) {
    assertCssValue(tokenCss, `--snicol-font-${family}`, value);
    const tailwindFamily = family === "text" ? "sans" : family;
    assert.ok(themeCss.includes(`--font-${tailwindFamily}: var(--snicol-font-${family});`));
  }
  for (const [size, value] of Object.entries(snicolTheme.typography.sizes)) {
    assertCssValue(tokenCss, `--snicol-text-${size}`, value);
    assert.ok(themeCss.includes(`--text-${size}: var(--snicol-text-${size});`));
  }
  for (const [weight, value] of Object.entries(snicolTheme.typography.weights)) {
    assertCssValue(tokenCss, `--snicol-font-weight-${weight}`, String(value));
    const tailwindWeight = weight === "regular" ? "normal" : weight;
    assert.ok(themeCss.includes(`--font-weight-${tailwindWeight}: var(--snicol-font-weight-${weight});`));
  }
  for (const [lineHeight, value] of Object.entries(snicolTheme.typography.lineHeights)) {
    assertCssValue(tokenCss, `--snicol-line-height-${lineHeight}`, String(value));
    assert.ok(themeCss.includes(`--leading-${lineHeight}: var(--snicol-line-height-${lineHeight});`));
  }
  for (const [spacing, value] of Object.entries(snicolTheme.spacing)) {
    assertCssValue(tokenCss, `--snicol-space-${spacing}`, value);
    if (spacing === "unit") {
      assert.ok(themeCss.includes("--spacing: var(--snicol-space-unit);"));
    } else {
      assert.ok(themeCss.includes(`--spacing-${spacing}: var(--snicol-space-${spacing});`));
    }
  }
  for (const [radius, value] of Object.entries(snicolTheme.radii)) {
    assertCssValue(tokenCss, `--snicol-radius-${radius}`, value);
    assert.ok(themeCss.includes(`--radius-${radius}: var(--snicol-radius-${radius});`));
  }
  for (const [shadow, value] of Object.entries(snicolTheme.shadows)) {
    assertCssValue(tokenCss, `--snicol-shadow-${shadow}`, value);
    assert.ok(themeCss.includes(`--shadow-${shadow}: var(--snicol-shadow-${shadow});`));
  }
  for (const [duration, value] of Object.entries(snicolTheme.motion.durations)) {
    const property = motionDurationProperty(duration);
    assertCssValue(tokenCss, property, value);
    assert.ok(themeCss.includes(`--duration-${duration}: var(${property});`));
  }
  assert.equal(snicolTheme.motion.durations.fast, "120ms");
  for (const [easing, value] of Object.entries(snicolTheme.motion.easings)) {
    const property = motionEasingProperty(easing);
    assertCssValue(tokenCss, property, value);
    assert.ok(themeCss.includes(`--ease-${easing}: var(${property});`));
  }
  for (const [tracking, value] of Object.entries(snicolTheme.typography.letterSpacing)) {
    assertCssValue(tokenCss, `--snicol-letter-spacing-${tracking}`, value);
    assert.ok(themeCss.includes(`--tracking-${tracking}: var(--snicol-letter-spacing-${tracking});`));
  }
});

test("the wordmark accent is copper", () => {
  assert.match(tokenCss, /--snicol-brand-copper:\s*#b4461f;/);
  assert.match(tokenCss, /--snicol-wordmark-accent:\s*var\(--snicol-brand-copper\);/);
  assert.doesNotMatch(tokenCss, /--snicol-brand-pine|--snicol-brand-olive/);
  assert.doesNotMatch(tokenCss, /--snicol-wordmark-accent:\s*var\(--brand-pop\)/);
  const screenDark = tokenCss.indexOf("@media screen {");
  const darkBlocks = tokenCss.slice(screenDark);
  assert.match(darkBlocks, /:root\[data-theme="dark"\][\s\S]*--snicol-brand-copper:\s*#ff9a6b;/);
  assert.match(darkBlocks, /:root:not\(\[data-theme="light"\]\)[\s\S]*--snicol-brand-copper:\s*#ff9a6b;/);
  assert.doesNotMatch(tokenCss, /data-snicol-scheme|data-wordmark/);
});

test("the scene and the hero divider share one height token in both themes", () => {
  assert.match(tokenCss, /--snicol-scene-height:\s*13\.75rem;/);
  assert.match(tokenCss, /--snicol-hero-divider-height:\s*4rem;/);
  assert.equal(tokenCss.match(/--snicol-scene-height:/g)?.length, 1);
  assert.equal(tokenCss.match(/--snicol-hero-divider-height:/g)?.length, 2);
  const screenDark = tokenCss.indexOf("@media screen {");
  const wide = tokenCss.indexOf("@media (min-width: 80rem)");
  const darkOnly = tokenCss.slice(screenDark, wide);
  assert.equal(darkOnly.includes("--snicol-scene-height"), false);
  assert.equal(darkOnly.includes("--snicol-hero-divider-height"), false);
  assert.match(tokenCss, /@media \(min-width: 80rem\)\s*\{\s*:root\s*\{\s*--snicol-hero-divider-height:\s*6rem;\s*\}/);
});

test("print keeps the light color tokens", () => {
  const screenDark = tokenCss.indexOf("@media screen {");
  const schemeDark = tokenCss.indexOf("@media screen and (prefers-color-scheme: dark)");
  assert.ok(screenDark > 0, "dark data-theme tokens must be limited to screen");
  assert.ok(schemeDark > screenDark, "prefers-color-scheme dark tokens must be limited to screen");
  assert.equal(tokenCss.slice(0, screenDark).includes("#12151c"), false);
  assert.equal(tokenCss.slice(screenDark).includes("#12151c"), true);
  assert.doesNotMatch(themeCss, /\.not-found\s*\{[^}]*background:/);
  assert.match(themeCss, /\.not-found\s*\{[^}]*width:\s*100%;/);
  assert.match(themeCss, /\.not-found\s*\{[^}]*padding-block:\s*var\(--snicol-space-8\);/);
  assert.match(themeCss, /\.not-found h1\s*\{[^}]*font-size:\s*var\(--snicol-text-4xl\);/);
});

test("retired gray-green surfaces and the non-status teal are absent", () => {
  const retired = [
    "#f1f3f1",
    "#f8faf9",
    "#1f292b",
    "#273438",
    "#e4e9e7",
    "#344147",
    "#e9edeb",
    "#58666b",
    "#d1d8d6",
    "#7358e8",
    "#d9f6f5",
    "#171c1e",
    "#edf1ee",
    "#20282b",
    "#d7e2df",
    "#1d2528",
    "#303a3d",
    "#e1e8e5",
    "#293235",
    "#b2bfbc",
    "#394447",
    "#b09aff",
    "#1c383c",
    "rgb(20 30 32",
    "rgb(72 211 222",
  ];
  for (const value of retired) {
    assert.equal(tokenCss.includes(value), false, `${value} remains in tokens.css`);
    assert.equal(source.includes(value), false, `${value} remains in tokens.ts`);
  }
  assert.match(tokenCss, /--status-positive: #007781;/);
  assert.match(tokenCss, /--status-positive: #7de2d1;/);
});
