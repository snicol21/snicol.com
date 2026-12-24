#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const shared = ["pnpm-lock.yaml", "pnpm-workspace.yaml", "package.json", ".vercelignore"];

const appWatchPaths = {
  "apps/home": [
    "apps/home",
    "apps/portfolio/src/content/projects.ts",
    "apps/design/src/content/catalog.ts",
    "packages/ui",
    "packages/auth",
    "scripts/preview-host.ts",
    ...shared,
  ],
  "apps/portfolio": ["apps/portfolio", "packages/ui", "packages/auth", ...shared],
  "apps/design": ["apps/design", "packages/ui", ...shared],
  "apps/content": ["apps/content", "packages/ui", "packages/auth", "scripts/preview-host.ts", ...shared],
  "apps/proxy": ["apps/proxy", "scripts/preview-host.ts", ...shared],
};

const fetchTimeoutMs = 15_000;

export function watchPaths(app) {
  return appWatchPaths[app] ?? [];
}

function git(cwd, args, timeout) {
  try {
    return spawnSync("git", args, {
      cwd,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      stdio: "ignore",
      timeout,
    });
  } catch {
    return { status: null };
  }
}

function hasCommit(cwd, sha) {
  return git(cwd, ["rev-parse", "--verify", "--quiet", `${sha}^{commit}`]).status === 0;
}

function fetchCommit(cwd, sha) {
  const fetched = git(cwd, ["fetch", "--depth=1", "origin", sha], fetchTimeoutMs);
  return !fetched.error && fetched.status === 0 && hasCommit(cwd, sha);
}

export function baseRevision(previous, has, fetchSha) {
  if (!/^[0-9a-f]{7,40}$/i.test(previous)) return null;
  try {
    if (has(previous)) return previous;
    if (fetchSha(previous)) return previous;
  } catch {
    return null;
  }
  return null;
}

function build() {
  process.exit(1);
}

function main() {
  const paths = watchPaths(process.argv[2]);
  if (paths.length === 0) build();

  const root = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
  if (root.status !== 0) build();
  const cwd = root.stdout.trim();

  const base = baseRevision(
    process.env.VERCEL_GIT_PREVIOUS_SHA ?? "",
    (sha) => hasCommit(cwd, sha),
    (sha) => fetchCommit(cwd, sha),
  );
  if (!base) build();

  const diff = git(cwd, ["diff", "--quiet", base, "HEAD", "--", ...paths]);
  if (diff.status === 0) process.exit(0);
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
