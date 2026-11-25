import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const workflowDir = new URL("../.github/workflows/", import.meta.url);
const workflow = readFileSync(new URL("./neon-preview-cleanup.yml", workflowDir), "utf8");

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
  assert.match(workflow, /"\$branch" = "main"/);
  assert.match(workflow, /case "\$branch" in\s*\n\s*preview\/\*/);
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
