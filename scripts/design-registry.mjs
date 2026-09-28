import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, posix, relative, resolve, sep } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";

export const layout = {
  registry: "packages/ui/registry.json",
  metadataDir: "packages/ui/registry",
  canonicalDir: "packages/ui/src/components/ui",
  app: "apps/design",
  fixture: "apps/design/src/registry-proof/button.tsx",
};

const registrySchema = "https://ui.shadcn.com/schema/registry.json";
const registryName = "snicol-ui";
const registryHomepage = "https://snicol.com";
const hostPackages = new Set(["react", "react-dom"]);
const shadcn = ["dlx", "shadcn@latest"];

const traverses = (path) => path.split(/[\\/]+/).includes("..");
const isRemote = (path) => /^[a-z][a-z\d+.-]*:\/\//i.test(path);

function refProblem(path, kind) {
  if (typeof path !== "string" || path === "") return `${kind} path must be a non-empty string`;
  if (isRemote(path)) return `${kind} path "${path}" must not be remote`;
  if (posix.isAbsolute(path) || /^[a-z]:[\\/]/i.test(path)) return `${kind} path "${path}" must be relative`;
  if (traverses(path)) return `${kind} path "${path}" cannot use parent-directory traversal`;
  return null;
}

export function loadTypeScript(root) {
  return createRequire(join(root, "packages/ui/package.json"))("typescript");
}

export function packageName(specifier) {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

const dependencyName = (dependency) => dependency.replace(/(?!^)@.*$/, "");

export function runtimePackages(ts, source, fileName) {
  const { outputText } = ts.transpileModule(source, {
    fileName,
    compilerOptions: {
      jsx: ts.JsxEmit.Preserve,
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ESNext,
      verbatimModuleSyntax: false,
    },
  });
  const specifiers = ts.preProcessFile(outputText, true, true).importedFiles.map((file) => file.fileName);
  const packages = specifiers
    .filter((specifier) => !specifier.startsWith(".") && !specifier.startsWith("/"))
    .map(packageName)
    .filter((name) => !hostPackages.has(name));
  return [...new Set(packages)].sort();
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function readMetadata(root) {
  const directory = join(root, layout.metadataDir);
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => readJson(join(directory, name)));
}

export function registryFromMetadata(root) {
  return {
    $schema: registrySchema,
    name: registryName,
    homepage: registryHomepage,
    items: readMetadata(root),
  };
}

export function writeRegistry(root) {
  const registry = registryFromMetadata(root);
  const path = join(root, layout.registry);
  const contents = `${JSON.stringify(registry, null, 2)}\n`;
  mkdirSync(dirname(path), { recursive: true });
  if (existsSync(path) && readFileSync(path, "utf8") === contents) return false;
  writeFileSync(path, contents);
  return true;
}

export function readRegistry(root) {
  const problems = [];
  const registry = readJson(join(root, layout.registry));
  const metadata = registryFromMetadata(root);
  if (!isDeepStrictEqual(registry, metadata)) {
    problems.push(`${layout.registry}: differs from ${layout.metadataDir}/*.json; run node scripts/design-registry.mjs generate`);
  }
  const items = (registry.items ?? []).map((item) => ({
    name: item.name,
    registryFile: layout.registry,
    dependencies: item.dependencies ?? [],
    files: (item.files ?? []).map((file) => ({
      ...file,
      resolved: resolve(root, dirname(layout.registry), file.path ?? ""),
    })),
  }));
  return { items, problems };
}

export function validateRegistry(root, ts = loadTypeScript(root)) {
  const { items, problems } = readRegistry(root);
  const canonicalDir = join(root, layout.canonicalDir);
  if (items.length === 0 && problems.length === 0) problems.push(`${layout.registry}: no registry items found`);
  const names = new Set();

  for (const item of items) {
    const where = `${item.registryFile} item "${item.name}"`;
    if (names.has(item.name)) problems.push(`${where}: duplicate item name`);
    names.add(item.name);
    if (!Array.isArray(item.dependencies) || item.dependencies.some((dependency) => typeof dependency !== "string")) {
      problems.push(`${where}: dependencies must be an array of package names`);
      continue;
    }
    if (item.files.length === 0) problems.push(`${where}: declares no files`);
    const declared = new Set(item.dependencies.map(dependencyName));

    for (const file of item.files) {
      const problem = refProblem(file.path, "file");
      if (problem) {
        problems.push(`${where}: ${problem}`);
        continue;
      }
      if (!existsSync(file.resolved) || !statSync(file.resolved).isFile()) {
        problems.push(`${where}: file "${file.path}" not found`);
        continue;
      }
      const real = realpathSync(file.resolved);
      if (!existsSync(canonicalDir) || !real.startsWith(`${realpathSync(canonicalDir)}${sep}`)) {
        problems.push(
          `${where}: file "${file.path}" resolves to ${relative(realpathSync(root), real)}, outside canonical ${layout.canonicalDir}`,
        );
        continue;
      }
      for (const name of runtimePackages(ts, readFileSync(real, "utf8"), real)) {
        if (!declared.has(name)) problems.push(`${where}: dependencies omit runtime import "${name}" from ${file.path}`);
      }
    }
  }
  return problems;
}

export function parseDryRunView(output) {
  const files = [];
  let current = null;
  for (const line of output.split(/\r?\n/)) {
    const header = line.match(/^├ (\S+) \((\w+)\)/);
    if (header) {
      current = null;
      files.push({ path: header[1], action: header[2], lines: [] });
    } else if (/^│ ┌/.test(line)) current = files.at(-1);
    else if (/^│ └/.test(line)) current = null;
    else if (current && line.startsWith("│ │")) current.lines.push(line.slice(4));
  }
  return files.map(({ lines, ...file }) => ({ ...file, content: lines.join("\n") }));
}

function fail(message) {
  throw new Error(message);
}

function run(root, args) {
  console.log(`$ pnpm ${args.join(" ")}`);
  const result = spawnSync("pnpm", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0", COREPACK_ENABLE_AUTO_PIN: "0" },
  });
  if (result.status !== 0) fail(`pnpm ${args.join(" ")} exited ${result.status}\n${result.stdout}${result.stderr}`);
  return result.stdout;
}

function assertValid(root) {
  const problems = validateRegistry(root);
  if (problems.length) fail(`Registry metadata is invalid:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
  console.log(`Registry metadata valid: ${readRegistry(root).items.map((item) => item.name).join(", ")}`);
}

function buildInto(root, buildDir) {
  run(root, [...shadcn, "build", basename(layout.registry), "-c", join(root, dirname(layout.registry)), "-o", buildDir]);
  for (const item of readRegistry(root).items) {
    const built = readJson(join(buildDir, `${item.name}.json`));
    if (JSON.stringify(built.dependencies ?? []) !== JSON.stringify(item.dependencies)) {
      fail(`${item.name}.json dependencies ${JSON.stringify(built.dependencies)} differ from metadata`);
    }
    item.files.forEach((file, index) => {
      if (built.files?.[index]?.content !== readFileSync(file.resolved, "utf8")) {
        fail(`${item.name}.json file ${index} differs from ${file.path}`);
      }
    });
  }
  console.log("Built registry items and verified their source content");
}

function build(root) {
  assertValid(root);
  const output = mkdtempSync(join(tmpdir(), "snicol-design-registry-"));
  try {
    buildInto(root, output);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}

function snapshot(root) {
  const status = spawnSync("git", ["status", "--porcelain=v1", "-z", "-uall"], { cwd: root, encoding: "utf8" });
  if (status.status !== 0) fail(`git status failed\n${status.stderr}`);
  const entries = new Map();
  for (const entry of status.stdout.split("\0").filter(Boolean)) {
    const path = entry.slice(3);
    const absolute = join(root, path);
    const content = existsSync(absolute) && lstatSync(absolute).isFile() ? readFileSync(absolute) : "";
    entries.set(path, `${entry.slice(0, 2)} ${createHash("sha256").update(content).digest("hex")}`);
  }
  return entries;
}

function changedPaths(before, after) {
  return [...new Set([...before.keys(), ...after.keys()])].filter((path) => before.get(path) !== after.get(path)).sort();
}

function proof(root) {
  writeRegistry(root);
  assertValid(root);
  run(root, [
    ...shadcn,
    "registry",
    "validate",
    basename(layout.registry),
    "-c",
    join(root, dirname(layout.registry)),
  ]);
  const output = mkdtempSync(join(tmpdir(), "snicol-design-registry-"));
  try {
    buildInto(root, output);
    const app = join(root, layout.app);
    const target = relative(app, dirname(join(root, layout.fixture))).split(sep).join("/");
    const fixture = relative(app, join(root, layout.fixture)).split(sep).join("/");
    if (!existsSync(join(app, "components.json"))) fail(`${layout.app}/components.json is required by shadcn add`);
    const appPackage = readJson(join(app, "package.json"));
    const appDependencies = { ...appPackage.dependencies, ...appPackage.devDependencies };
    const item = readRegistry(root).items.find((entry) => entry.name === basename(layout.fixture, ".tsx"));
    if (!item) fail(`No registry item named ${basename(layout.fixture, ".tsx")}`);
    if (item.files.length !== 1) fail(`${item.name} must declare exactly one file for this fixture`);
    const undeclared = item.dependencies.map(dependencyName).filter((name) => !(name in appDependencies));
    if (undeclared.length) fail(`${layout.app}/package.json must declare ${undeclared.join(", ")} before the CLI copy`);

    const itemJson = join(output, `${item.name}.json`);
    const expected = readFileSync(item.files[0].resolved, "utf8");
    const addArgs = ["add", itemJson, "-p", target, "-c", app];
    const preview = parseDryRunView(run(root, [...shadcn, ...addArgs, "--dry-run", "--view"]));
    if (preview.length !== 1 || preview[0].path !== fixture) {
      fail(`shadcn add --dry-run planned ${JSON.stringify(preview.map((file) => file.path))}, expected ["${fixture}"]`);
    }
    if (preview[0].content !== expected) fail(`shadcn add --dry-run content differs from ${item.files[0].path}`);
    console.log(`Dry run plans ${preview[0].action} ${layout.fixture} with canonical content`);

    const before = snapshot(root);
    run(root, [...shadcn, ...addArgs, "--yes", "--overwrite"]);
    const changed = changedPaths(before, snapshot(root)).filter((path) => path !== layout.fixture);
    if (changed.length) fail(`shadcn add touched files outside the fixture:\n${changed.map((path) => `  - ${path}`).join("\n")}`);
    if (readFileSync(join(root, layout.fixture), "utf8") !== expected) fail(`${layout.fixture} differs from canonical source`);
    console.log(`CLI copy verified at ${layout.fixture}; no other working-tree file changed`);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}

const modes = {
  generate: writeRegistry,
  validate: assertValid,
  build,
  proof,
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = modes[process.argv[2]];
  if (!mode) {
    console.error("Usage: node scripts/design-registry.mjs <generate|validate|build|proof>");
    process.exit(2);
  }
  try {
    mode(fileURLToPath(new URL("..", import.meta.url)));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
