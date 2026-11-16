import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const layoutSource = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
const indexSource = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const catalogDetailSource = readFileSync(new URL("./catalog/[slug]/page.tsx", import.meta.url), "utf8");
const registryProofSource = readFileSync(new URL("./registry-proof/page.tsx", import.meta.url), "utf8");
const motionSource = readFileSync(new URL("./motion/page.tsx", import.meta.url), "utf8");
const wasatchSource = readFileSync(new URL("./wasatch/page.tsx", import.meta.url), "utf8");
const wordmarkOptionsSource = readFileSync(new URL("../components/wordmark-options.tsx", import.meta.url), "utf8");

test("design asks Home for the session and does not verify the cookie itself", () => {
  const shell = readFileSync(new URL("./design-shell.tsx", import.meta.url), "utf8");
  assert.match(shell, /session=\{\{ kind: "discover" \}\}/);
  assert.doesNotMatch(shell, /@snicol\/auth|SNICOL_AUTH_/);
});

test("the root layout wraps every design route in the shared Design shell", () => {
  assert.match(layoutSource, /import \{ DesignShell \} from "\.\/design-shell"/);
  assert.match(layoutSource, /<DesignShell>\s*<TooltipProvider/);
  assert.doesNotMatch(layoutSource, /@snicol\/ui\/components"/);
});

test("design index keeps catalog content and only the shared display control remains", () => {
  assert.match(indexSource, /@snicol\/ui \{catalog\.length\} components ready/);
  assert.match(indexSource, /<TokenPalette \/>/);
  assert.match(indexSource, /<TypeScale \/>/);
  assert.match(indexSource, /<WordmarkOptions \/>/);
  assert.match(wordmarkOptionsSource, /Wordmark color options/);
  assert.doesNotMatch(wordmarkOptionsSource, /#[0-9a-fA-F]{3,8}/);
  assert.match(indexSource, /<StaticShowcase \/>/);
  assert.match(indexSource, /<InteractiveShowcase \/>/);
  assert.match(indexSource, /<CatalogList entries=\{catalog\} \/>/);
  assert.match(indexSource, /href="\/registry-proof"/);
  assert.match(indexSource, /href="\/motion"/);
  assert.match(indexSource, /href="\/wasatch"/);
  assert.doesNotMatch(indexSource, /ThemeToggle/);
  assert.doesNotMatch(indexSource, /Snicol \/ Design/);
  assert.doesNotMatch(indexSource, /site-display|SiteDisplayControl/);
});

test("catalog detail and registry proof rely on the root Design shell", () => {
  assert.match(catalogDetailSource, /className="back-link snicol-link" href="\/"/);
  assert.match(registryProofSource, /className="back-link snicol-link" href="\/"/);
  assert.doesNotMatch(catalogDetailSource, /SiteShell|ThemeToggle|Snicol \//);
  assert.doesNotMatch(registryProofSource, /SiteShell|ThemeToggle|Snicol \//);
});

test("the motion page relies on the root Design shell", () => {
  assert.match(motionSource, /className="back-link snicol-link" href="\/"/);
  assert.match(motionSource, /prefers-reduced-motion/);
  assert.match(motionSource, /<MotionBoop \/>/);
  assert.doesNotMatch(motionSource, /SiteShell|ThemeToggle|Snicol \//);
});

test("the Wasatch page relies on the root Design shell", () => {
  assert.match(wasatchSource, /className="back-link snicol-link" href="\/"/);
  assert.match(wasatchSource, /<MediaFrame/);
  assert.match(wasatchSource, /prefers-reduced-motion/);
  assert.doesNotMatch(wasatchSource, /SiteShell|ThemeToggle|Snicol \//);
});
