import { createHash } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Next 16 keeps an exclusive lock on apps/content/.next/dev. A second `next dev`
// there exits. The API key browser test and the drawer browser test both start one.
const contentDir = resolve(dirname(fileURLToPath(import.meta.url)), "../apps/content");
const lockPath = resolve(
  tmpdir(),
  `snicol-content-next-dev-${createHash("sha256").update(contentDir).digest("hex").slice(0, 16)}.lock`,
);

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function acquireContentDevLock() {
  for (;;) {
    try {
      writeFileSync(lockPath, String(process.pid), { flag: "wx" });
      return;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      let holderText = "";
      try {
        holderText = readFileSync(lockPath, "utf8").trim();
      } catch {
        continue;
      }
      if (!holderText) {
        await new Promise((resolveWait) => setTimeout(resolveWait, 50));
        try {
          holderText = readFileSync(lockPath, "utf8").trim();
        } catch {
          continue;
        }
      }
      const holder = Number(holderText);
      if (!holderText || !Number.isInteger(holder) || holder <= 0 || !alive(holder)) {
        rmSync(lockPath, { force: true });
        continue;
      }
      await new Promise((resolveWait) => setTimeout(resolveWait, 200));
    }
  }
}

function releaseContentDevLock() {
  try {
    if (Number(readFileSync(lockPath, "utf8")) !== process.pid) return;
  } catch {
    return;
  }
  rmSync(lockPath, { force: true });
}

export async function withContentDevServer(run) {
  await acquireContentDevLock();
  try {
    return await run();
  } finally {
    releaseContentDevLock();
  }
}
