import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { removeCreatedEnvFiles, writeEnvFileIfMissing } from "./header-env-files.mjs";

test("check:headers writes missing env files and removes only the files it created", () => {
  const dir = mkdtempSync(join(tmpdir(), "snicol-header-env-"));
  const created = [];
  const fresh = join(dir, "fresh.env.local");
  const kept = join(dir, "kept.env.local");
  writeFileSync(kept, "SNICOL_AUTH_SECRET=keep\n");
  assert.equal(writeEnvFileIfMissing(fresh, "SNICOL_AUTH_SECRET=new\n", created), true);
  assert.equal(writeEnvFileIfMissing(kept, "SNICOL_AUTH_SECRET=overwrite\n", created), false);
  assert.equal(readFileSync(kept, "utf8"), "SNICOL_AUTH_SECRET=keep\n");
  assert.deepEqual(created, [fresh]);
  removeCreatedEnvFiles(created);
  assert.equal(existsSync(fresh), false);
  assert.equal(existsSync(kept), true);
  assert.deepEqual(created, []);
});

test("check:headers env cleanup runs on exit and on SIGTERM", async () => {
  const dir = mkdtempSync(join(tmpdir(), "snicol-header-env-"));
  const helper = pathToFileURL(fileURLToPath(new URL("./header-env-files.mjs", import.meta.url))).href;
  const target = join(dir, ".env.local");
  const child = spawn(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
        import { writeEnvFileIfMissing, installCreatedEnvCleanup } from ${JSON.stringify(helper)};
        const created = [];
        installCreatedEnvCleanup(created);
        writeEnvFileIfMissing(${JSON.stringify(target)}, "SNICOL_AUTH_SECRET=temp\\n", created);
        process.stdout.write("ready\\n");
        setInterval(() => {}, 1000);
      `,
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  await new Promise((resolve, reject) => {
    child.stdout.on("data", (chunk) => {
      if (String(chunk).includes("ready")) resolve();
    });
    child.on("error", reject);
    child.on("exit", (code) => reject(new Error(`child exited before ready: ${code}`)));
  });
  assert.equal(existsSync(target), true);
  child.kill("SIGTERM");
  const code = await new Promise((resolve) => child.on("exit", resolve));
  assert.equal(code, 1);
  assert.equal(existsSync(target), false);
});
