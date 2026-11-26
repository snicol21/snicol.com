import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const workflowDir = new URL("../.github/workflows/", import.meta.url);
const workflow = readFileSync(new URL("./neon-preview-cleanup.yml", workflowDir), "utf8");
const allowlist =
  'case "$HEAD_REF" in *[!A-Za-z0-9._/-]*) echo "run=false" >> "$GITHUB_OUTPUT"; exit 0 ;; esac';

function allowlistAllows(headRef) {
  const output = join(mkdtempSync(join(tmpdir(), "neon-guard-")), "out");
  const result = spawnSync("bash", ["-c", `${allowlist}\necho "run=true" >> "$GITHUB_OUTPUT"\n`], {
    env: { HEAD_REF: headRef, GITHUB_OUTPUT: output },
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  return readFileSync(output, "utf8").includes("run=true");
}

test("the Neon preview cleanup workflow only deletes preview branches and only reads the repo", () => {
  assert.match(workflow, /permissions:\s*\n\s*contents:\s*read\s*\n/);
  assert.doesNotMatch(workflow, /contents:\s*write/);
  assert.match(workflow, /runs-on:\s*ubuntu-latest/);
  assert.match(workflow, /pull_request:[\s\S]*types:\s*\[closed\]/);
  assert.match(workflow, /project_id:\s*misty-dawn-25307551/);
  assert.match(workflow, /neondatabase\/delete-branch-action@4468d825d5a88ef4012f1705a82f02ec3072f776/);
  assert.match(workflow, /branch="preview\/\$\{HEAD_REF\}"/);
  assert.match(workflow, /branch:\s*\$\{\{\s*steps\.guard\.outputs\.branch\s*\}\}/);
  assert.match(workflow, /HEAD_REF" = "main"/);
  assert.doesNotMatch(workflow, /"\$branch" = "main"/);
  assert.match(workflow, /case "\$branch" in\s*\n\s*preview\/\*/);
  assert.ok(workflow.includes(allowlist), "HEAD_REF allowlist is missing");
  assert.ok(
    workflow.indexOf(allowlist) < workflow.indexOf('branch="preview/${HEAD_REF}"'),
    "the allowlist runs before the branch name is built",
  );
  assert.equal(allowlistAllows("cursor/foo-bar_1.2"), true);
  for (const sample of ["foo$(id)", "foo`id`", "a;b", "a|b", "a&b", 'a"b', "a'b"]) {
    assert.equal(allowlistAllows(sample), false, sample);
  }
  assert.match(workflow, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
  assert.match(workflow, /continue-on-error:\s*true/);
  assert.match(workflow, /-z "\$NEON_API_KEY"/);
  const secrets = [...workflow.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1]);
  assert.deepEqual([...new Set(secrets)], ["NEON_API_KEY"]);
  assert.doesNotMatch(workflow, /branch:\s*\$\{\{\s*github\./);

  const files = readdirSync(workflowDir);
  const neonFiles = files.filter((name) => {
    const text = readFileSync(new URL(name, workflowDir), "utf8");
    return name.includes("neon") || text.includes("neondatabase") || text.includes("NEON_");
  });
  assert.deepEqual(neonFiles, ["neon-preview-cleanup.yml"]);
});
