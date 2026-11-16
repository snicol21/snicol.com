import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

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
