import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { baseRevision, watchPaths } from "./vercel-ignore.mjs";

const script = fileURLToPath(new URL("./vercel-ignore.mjs", import.meta.url));

function run(app, env, cwd) {
  return spawnSync("node", [script, app], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
}

test("a missing parent commit builds", () => {
  assert.equal(baseRevision("", () => false), null);
  assert.equal(baseRevision("deadbeef", () => false), null);

  const dir = mkdtempSync(join(tmpdir(), "vercel-ignore-"));
  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: "vercel-ignore",
    GIT_AUTHOR_EMAIL: "vercel-ignore@example.com",
    GIT_COMMITTER_NAME: "vercel-ignore",
    GIT_COMMITTER_EMAIL: "vercel-ignore@example.com",
  };
  assert.equal(spawnSync("git", ["init"], { cwd: dir, env: gitEnv }).status, 0);
  assert.equal(
    spawnSync("git", ["commit", "--allow-empty", "-m", "init"], { cwd: dir, env: gitEnv }).status,
    0,
  );
  const result = run("apps/home", { ...gitEnv, VERCEL_GIT_PREVIOUS_SHA: "" }, dir);
  assert.equal(result.status, 1);
});

test("a missing previous SHA falls back to HEAD^", () => {
  const parent = spawnSync("git", ["rev-parse", "HEAD^"], { encoding: "utf8" });
  assert.equal(parent.status, 0);
  const sha = parent.stdout.trim();
  assert.equal(baseRevision("", (rev) => rev === "HEAD^"), "HEAD^");
  assert.equal(baseRevision("deadbeef", (rev) => rev === "HEAD^"), "HEAD^");
  assert.equal(baseRevision(sha, () => true), sha);

  const fallback = run("apps/proxy", { VERCEL_GIT_PREVIOUS_SHA: "deadbeef" });
  const explicit = run("apps/proxy", { VERCEL_GIT_PREVIOUS_SHA: sha });
  const diff = spawnSync("git", ["diff", "--quiet", "HEAD^", "HEAD", "--", ...watchPaths("apps/proxy")]);
  assert.equal(fallback.status, explicit.status);
  assert.equal(fallback.status, diff.status === 0 ? 0 : 1);
});

test("home watches the auth package and the other apps do not", () => {
  for (const app of ["apps/home", "apps/portfolio", "apps/design", "apps/proxy"]) {
    assert.equal(watchPaths(app).includes(".vercelignore"), true);
    assert.equal(watchPaths(app).includes("pnpm-lock.yaml"), true);
    assert.equal(watchPaths(app).includes("package.json"), true);
  }
  assert.equal(watchPaths("apps/home").includes("packages/auth"), true);
  assert.equal(watchPaths("apps/home").includes("packages/ui"), true);
  assert.equal(watchPaths("apps/portfolio").includes("packages/auth"), false);
  assert.equal(watchPaths("apps/portfolio").includes("packages/ui"), true);
  assert.equal(watchPaths("apps/design").includes("packages/auth"), false);
  assert.equal(watchPaths("apps/proxy").includes("packages/auth"), false);
  assert.equal(watchPaths("apps/missing").length, 0);
});

test("no watched change skips, and a package change builds", () => {
  const head = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" });
  assert.equal(head.status, 0);
  assert.equal(run("apps/home", { VERCEL_GIT_PREVIOUS_SHA: head.stdout.trim() }).status, 0);

  const changed = spawnSync("git", ["rev-parse", "950418521e5250196abf4356a24a701dcd2ba34a"], {
    encoding: "utf8",
  });
  assert.equal(changed.status, 0);
  assert.equal(run("apps/home", { VERCEL_GIT_PREVIOUS_SHA: changed.stdout.trim() }).status, 1);
});
