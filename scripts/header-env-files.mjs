import { existsSync, unlinkSync, writeFileSync } from "node:fs";

export function writeEnvFileIfMissing(path, contents, created) {
  if (existsSync(path)) return false;
  writeFileSync(path, contents);
  created.push(path);
  return true;
}

export function removeCreatedEnvFiles(created) {
  while (created.length > 0) {
    const path = created.pop();
    try {
      unlinkSync(path);
    } catch {
      /* the file is already gone */
    }
  }
}

export function installCreatedEnvCleanup(created, onCleanup) {
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    removeCreatedEnvFiles(created);
    onCleanup?.();
  };
  process.on("exit", cleanup);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(signal, () => {
      cleanup();
      process.exit(1);
    });
  }
  return cleanup;
}
