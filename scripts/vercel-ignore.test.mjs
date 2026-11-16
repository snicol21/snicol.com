import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { watchPaths } from "./vercel-ignore.mjs";

function run(env) {
  return spawnSync("node", ["scripts/vercel-ignore.mjs", "apps/home"], {
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
}

test("an unset or unknown previous SHA builds", () => {
  assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: "" }).status, 1);
  assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: "deadbeef" }).status, 1);
});

test("home watches the auth package and the other apps do not", () => {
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
  assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: head.stdout.trim() }).status, 0);

  const changed = spawnSync("git", ["rev-parse", "950418521e5250196abf4356a24a701dcd2ba34a"], {
    encoding: "utf8",
  });
  assert.equal(changed.status, 0);
  assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: changed.stdout.trim() }).status, 1);
});
