import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  loadTypeScript,
  parseDryRunView,
  registryFromMetadata,
  runtimePackages,
  validateRegistry,
  writeRegistry,
} from "./design-registry.mjs";

const repo = fileURLToPath(new URL("..", import.meta.url));
const ts = loadTypeScript(repo);
const button = readFileSync(join(repo, "packages/ui/src/components/ui/button.tsx"), "utf8");
const buttonItem = {
  name: "button",
  type: "registry:ui",
  title: "Button",
  description: "Button variants from the canonical @snicol/ui source.",
  dependencies: ["class-variance-authority", "cn", "radix-ui"],
  files: [{ path: "src/components/ui/button.tsx", type: "registry:ui" }],
};
const rootRegistry = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "snicol-ui",
  homepage: "https://snicol.com",
  items: [buttonItem],
};

function fixtureRepo(files) {
  const root = mkdtempSync(join(tmpdir(), "design-registry-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof content === "string" ? content : `${JSON.stringify(content, null, 2)}\n`);
  }
  return root;
}

function problemsFor(files) {
  const root = fixtureRepo(files);
  try {
    return validateRegistry(root, ts);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const valid = {
  "packages/ui/registry.json": rootRegistry,
  "packages/ui/registry/button.json": buttonItem,
  "packages/ui/src/components/ui/button.tsx": button,
};

test("repository registry metadata is valid", () => {
  assert.deepEqual(validateRegistry(repo, ts), []);
});

test("registry generation uses item metadata and is idempotent", () => {
  const root = fixtureRepo({ "packages/ui/registry/button.json": buttonItem });
  try {
    assert.deepEqual(registryFromMetadata(root), rootRegistry);
    assert.equal(writeRegistry(root), true);
    assert.equal(writeRegistry(root), false);
    assert.deepEqual(JSON.parse(readFileSync(join(root, "packages/ui/registry.json"), "utf8")), rootRegistry);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runtime imports come from emitted JavaScript, so type-only React drops out", () => {
  assert.deepEqual(runtimePackages(ts, button, "button.tsx"), ["class-variance-authority", "cn", "radix-ui"]);
  const source =
    'import type { A } from "types-only"\nimport { b } from "@scope/pkg/sub"\nimport "./local"\nexport const c = b as A\n';
  assert.deepEqual(runtimePackages(ts, source, "c.tsx"), ["@scope/pkg"]);
});

test("registry item metadata references the canonical source", () => {
  assert.deepEqual(problemsFor(valid), []);
});

test("a missing canonical source fails", () => {
  const { "packages/ui/src/components/ui/button.tsx": _, ...files } = valid;
  assert.deepEqual(problemsFor(files), ['packages/ui/registry.json item "button": file "src/components/ui/button.tsx" not found']);
});

test("metadata that omits a runtime dependency fails", () => {
  const item = { ...buttonItem, dependencies: ["class-variance-authority", "cn"] };
  const files = {
    ...valid,
    "packages/ui/registry.json": { ...rootRegistry, items: [item] },
    "packages/ui/registry/button.json": item,
  };
  assert.deepEqual(problemsFor(files), [
    'packages/ui/registry.json item "button": dependencies omit runtime import "radix-ui" from src/components/ui/button.tsx',
  ]);
});

test("a stale root registry fails against its item metadata", () => {
  const stale = { ...buttonItem, dependencies: ["class-variance-authority", "cn"] };
  assert.deepEqual(problemsFor({ ...valid, "packages/ui/registry.json": { ...rootRegistry, items: [stale] } }), [
    "packages/ui/registry.json: differs from packages/ui/registry/*.json; run node scripts/design-registry.mjs generate",
    'packages/ui/registry.json item "button": dependencies omit runtime import "radix-ui" from src/components/ui/button.tsx',
  ]);
});

test("a second source implementation outside the canonical directory fails", () => {
  const item = { ...buttonItem, files: [{ path: "src/registry/button.tsx", type: "registry:ui" }] };
  const files = {
    ...valid,
    "packages/ui/registry.json": { ...rootRegistry, items: [item] },
    "packages/ui/registry/button.json": item,
    "packages/ui/src/registry/button.tsx": button,
  };
  assert.deepEqual(problemsFor(files), [
    'packages/ui/registry.json item "button": file "src/registry/button.tsx" resolves to packages/ui/src/registry/button.tsx, outside canonical packages/ui/src/components/ui',
  ]);
});

test("parent-directory file paths fail before CLI build", () => {
  const item = { ...buttonItem, files: [{ path: "../src/components/ui/button.tsx", type: "registry:ui" }] };
  const files = {
    ...valid,
    "packages/ui/registry.json": { ...rootRegistry, items: [item] },
    "packages/ui/registry/button.json": item,
  };
  assert.deepEqual(problemsFor(files), [
    'packages/ui/registry.json item "button": file path "../src/components/ui/button.tsx" cannot use parent-directory traversal',
  ]);
});

test("dry-run view output parses into planned files with exact content", () => {
  const output = [
    "┌ shadcn add /tmp/button.json (dry run)",
    "│",
    "├ src/registry-proof/button.tsx (create) 3 lines",
    "│ ┌──────────",
    '│ │ export const a = "│ │"',
    "│ │ ",
    "│ │ ",
    "│ └──────────",
    "│",
    "└ Run without --dry-run to apply.",
  ].join("\n");
  assert.deepEqual(parseDryRunView(output), [
    { path: "src/registry-proof/button.tsx", action: "create", content: 'export const a = "│ │"\n\n' },
  ]);
});
