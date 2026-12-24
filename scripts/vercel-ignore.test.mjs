import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { baseRevision, watchPaths } from "./vercel-ignore.mjs";

const script = fileURLToPath(new URL("./vercel-ignore.mjs", import.meta.url));
const missingSha = "0123456789abcdef0123456789abcdef01234567";

function run(app, env, cwd) {
  return spawnSync("node", [script, app], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...env },
  });
}

function git(cwd, args, env) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", env });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

function gitEnv() {
  return {
    ...process.env,
    GIT_AUTHOR_NAME: "vercel-ignore",
    GIT_AUTHOR_EMAIL: "vercel-ignore@example.com",
    GIT_COMMITTER_NAME: "vercel-ignore",
    GIT_COMMITTER_EMAIL: "vercel-ignore@example.com",
    GIT_TERMINAL_PROMPT: "0",
  };
}

test("an empty or invalid previous SHA builds", () => {
  assert.equal(baseRevision("", () => true, () => true), null);
  assert.equal(baseRevision("HEAD^", () => true, () => true), null);
  assert.equal(run("apps/proxy", { VERCEL_GIT_PREVIOUS_SHA: "" }).status, 1);
});

test("a previous SHA already in the clone is diffed", () => {
  const head = git(undefined, ["rev-parse", "HEAD"], process.env);
  let fetched = false;
  assert.equal(
    baseRevision(head, () => true, () => {
      fetched = true;
      return true;
    }),
    head,
  );
  assert.equal(fetched, false);
  assert.equal(run("apps/home", { VERCEL_GIT_PREVIOUS_SHA: head }).status, 0);
  assert.equal(
    run("apps/home", { VERCEL_GIT_PREVIOUS_SHA: "950418521e5250196abf4356a24a701dcd2ba34a" }).status,
    1,
  );
});

test("a previous SHA missing from the clone is fetched and then diffed", () => {
  const env = gitEnv();
  const origin = mkdtempSync(join(tmpdir(), "vercel-ignore-origin-"));
  const clone = mkdtempSync(join(tmpdir(), "vercel-ignore-clone-"));
  git(origin, ["init", "-b", "main"], env);
  git(origin, ["config", "uploadpack.allowReachableSHA1InWant", "true"], env);
  git(origin, ["commit", "--allow-empty", "-m", "base"], env);
  const previous = git(origin, ["rev-parse", "HEAD"], env);
  git(origin, ["commit", "--allow-empty", "-m", "tip"], env);
  git(undefined, ["clone", "--depth=1", "--no-local", origin, clone], env);
  const seen = spawnSync("git", ["cat-file", "-e", `${previous}^{commit}`], { cwd: clone, env });
  assert.notEqual(seen.status, 0);
  assert.equal(baseRevision(previous, () => false, () => true), previous);
  assert.equal(run("apps/proxy", { ...env, VERCEL_GIT_PREVIOUS_SHA: previous }, clone).status, 0);
});

test("a failed fetch builds", () => {
  assert.equal(baseRevision(missingSha, () => false, () => false), null);
  assert.equal(
    baseRevision(missingSha, () => false, () => {
      throw new Error("fetch failed");
    }),
    null,
  );

  const env = gitEnv();
  const dir = mkdtempSync(join(tmpdir(), "vercel-ignore-offline-"));
  git(dir, ["init", "-b", "main"], env);
  git(dir, ["commit", "--allow-empty", "-m", "only"], env);
  git(dir, ["remote", "add", "origin", join(dir, "missing-remote")], env);
  assert.equal(run("apps/home", { ...env, VERCEL_GIT_PREVIOUS_SHA: missingSha }, dir).status, 1);
});

test("home watches the auth package and the other apps do not", () => {
  for (const app of ["apps/home", "apps/portfolio", "apps/design", "apps/proxy", "apps/content"]) {
    assert.equal(watchPaths(app).includes(".vercelignore"), true);
    assert.equal(watchPaths(app).includes("pnpm-lock.yaml"), true);
    assert.equal(watchPaths(app).includes("package.json"), true);
  }
  assert.equal(watchPaths("apps/home").includes("packages/auth"), true);
  assert.equal(watchPaths("apps/home").includes("packages/ui"), true);
  assert.equal(watchPaths("apps/home").includes("apps/portfolio/src/content/projects.ts"), true);
  assert.equal(watchPaths("apps/home").includes("apps/design/src/content/catalog.ts"), true);
  assert.equal(watchPaths("apps/content").includes("packages/auth"), true);
  assert.equal(watchPaths("apps/home").includes("scripts/preview-host.ts"), true);
  assert.equal(watchPaths("apps/content").includes("scripts/preview-host.ts"), true);
  assert.equal(watchPaths("apps/proxy").includes("scripts/preview-host.ts"), true);
  assert.equal(watchPaths("apps/portfolio").includes("scripts/preview-host.ts"), false);
  assert.equal(watchPaths("apps/content").includes("packages/ui"), true);
  assert.equal(watchPaths("apps/content").includes("apps/content"), true);
  assert.equal(watchPaths("apps/portfolio").includes("packages/auth"), true);
  assert.equal(watchPaths("apps/portfolio").includes("packages/ui"), true);
  assert.equal(watchPaths("apps/design").includes("packages/auth"), false);
  assert.equal(watchPaths("apps/proxy").includes("packages/auth"), false);
  assert.equal(watchPaths("apps/missing").length, 0);
});

test("a design catalog edit fails the home ignore diff", () => {
  const env = gitEnv();
  const repo = mkdtempSync(join(tmpdir(), "vercel-ignore-catalog-"));
  git(repo, ["init", "-b", "main"], env);
  git(repo, ["config", "user.name", "vercel-ignore"], env);
  git(repo, ["config", "user.email", "vercel-ignore@example.com"], env);
  spawnSync("mkdir", ["-p", "apps/design/src/content"], { cwd: repo });
  spawnSync("mkdir", ["-p", "apps/home"], { cwd: repo });
  writeFileSync(join(repo, "apps/design/src/content/catalog.ts"), "export const catalog = 1;\n");
  writeFileSync(join(repo, "apps/home/readme.txt"), "home\n");
  git(repo, ["add", "."], env);
  git(repo, ["commit", "-m", "base"], env);
  const parent = git(repo, ["rev-parse", "HEAD"], env);
  writeFileSync(join(repo, "apps/design/src/content/catalog.ts"), "export const catalog = 2;\n");
  git(repo, ["add", "apps/design/src/content/catalog.ts"], env);
  git(repo, ["commit", "-m", "catalog"], env);
  const commit = git(repo, ["rev-parse", "HEAD"], env);
  const fileDiff = spawnSync("git", [
    "diff",
    "--quiet",
    parent,
    commit,
    "--",
    "apps/design/src/content/catalog.ts",
  ], { cwd: repo });
  assert.equal(fileDiff.status, 1);
  const watched = spawnSync("git", ["diff", "--quiet", parent, commit, "--", ...watchPaths("apps/home")], { cwd: repo });
  assert.equal(watched.status, 1);
});
