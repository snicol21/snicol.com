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
      "statusPositive",
      "statusCaution",
      "statusNegative",
      "pageLight",
    ],
  },
  typography: {
    families: ["text", "display"],
    sizes: ["xs", "sm", "base", "lg", "xl", "2xl", "3xl"],
    weights: ["regular", "medium", "semibold", "bold"],
    lineHeights: ["tight", "normal", "relaxed"],
    letterSpacing: ["tight", "normal", "wide"],
  },
  spacing: ["0", "1", "2", "3", "4", "6", "8", "12", "16", "unit"],
  radii: ["none", "sm", "md", "lg", "pill"],
  shadows: ["subtle", "raised", "glow"],
  motion: {
    durations: ["instant", "fast", "normal", "slow", "spring"],
    easings: ["standard", "spring"],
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
  return `--snicol-motion-duration-${name}`;
}

function motionEasingProperty(name) {
  if (name === "spring") return "--snicol-ease-spring";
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

test("text and focus colors meet WCAG AA contrast thresholds", () => {
  for (const scheme of ["light", "dark"]) {
    const colors = snicolTheme.colors[scheme];
    for (const role of ["foreground", "mutedForeground", "statusPositive", "statusCaution", "statusNegative"]) {
      assert.ok(
        contrastRatio(colors[role], colors.background) >= 4.5,
        `${scheme}.${role} must reach 4.5:1 against the background`,
      );
    }
    assert.ok(contrastRatio(colors.primaryForeground, colors.primary) >= 4.5);
    assert.ok(contrastRatio(colors.accentForeground, colors.accent) >= 4.5);
    assert.ok(contrastRatio(colors.ring, colors.background) >= 3);
  }
});

test("semantic values match CSS variables and Tailwind v4 theme aliases", () => {
  assert.match(themeCss, /@theme inline\s*\{/);
  assert.match(themeCss, /:focus-visible\s*\{\s*outline:\s*2px solid var\(--ring\);/);
  assert.match(themeCss, /@utility duration-\*\s*\{\s*transition-duration:\s*--value\(--duration-\*\);\s*\}/);

  for (const scheme of ["light", "dark"]) {
    for (const [role, value] of Object.entries(snicolTheme.colors[scheme])) {
      const property = `--${kebabCase(role)}`;
      assertCssValue(tokenCss, property, value);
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
