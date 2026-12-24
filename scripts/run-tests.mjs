#!/usr/bin/env node
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function run(command, args) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: "inherit", env: process.env });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolveRun();
      else reject(new Error(`${command} ${args.join(" ")} exited ${code ?? signal}`));
    });
  });
}

async function runParallel(jobs) {
  const results = await Promise.allSettled(jobs.map(([command, args]) => run(command, args)));
  const failed = results.filter((result) => result.status === "rejected");
  if (failed.length > 0) {
    throw new Error(failed.map((result) => result.reason?.message ?? String(result.reason)).join("\n"));
  }
}

await runParallel([
  ["pnpm", ["--filter", "@snicol/ui", "test"]],
  ["pnpm", ["--filter", "@snicol/content", "test"]],
  ["pnpm", ["--filter", "home", "test"]],
  ["pnpm", ["--filter", "portfolio", "test"]],
  ["pnpm", ["--filter", "design", "test"]],
]);
await runParallel([
  ["pnpm", ["--filter", "@snicol/auth", "test"]],
  ["pnpm", ["--filter", "content", "test"]],
]);
const scriptTests = readdirSync(resolve(root, "scripts"))
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => `scripts/${name}`);
await run("node", ["--test", "--test-concurrency=2", ...scriptTests]);
await run("pnpm", ["--filter", "@snicol/auth", "exec", "tsx", "--test", "../../scripts/preview-routing.test.ts"]);
