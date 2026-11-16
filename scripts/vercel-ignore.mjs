import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const shared = ["pnpm-lock.yaml", "pnpm-workspace.yaml", "package.json"];

const appWatchPaths = {
  "apps/home": ["apps/home", "packages/ui", "packages/auth", ...shared],
  "apps/portfolio": ["apps/portfolio", "packages/ui", ...shared],
  "apps/design": ["apps/design", "packages/ui", ...shared],
  "apps/proxy": ["apps/proxy", ...shared],
};

export function watchPaths(app) {
  return appWatchPaths[app] ?? [];
}

function build() {
  process.exit(1);
}

function main() {
  const app = process.argv[2];
  const paths = watchPaths(app);
  if (paths.length === 0) build();

  const previous = process.env.VERCEL_GIT_PREVIOUS_SHA ?? "";
  if (!/^[0-9a-f]{7,40}$/i.test(previous)) build();

  const root = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
  if (root.status !== 0) build();
  const cwd = root.stdout.trim();

  const known = spawnSync("git", ["cat-file", "-e", `${previous}^{commit}`], { cwd, stdio: "ignore" });
  if (known.status !== 0) build();

  const diff = spawnSync("git", ["diff", "--quiet", previous, "HEAD", "--", ...paths], {
    cwd,
    stdio: "ignore",
  });

  if (diff.status === 0) process.exit(0);
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
