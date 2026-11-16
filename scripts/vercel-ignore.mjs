import { spawnSync } from "node:child_process";

const app = process.argv[2];
const apps = new Set(["apps/home", "apps/portfolio", "apps/design", "apps/proxy"]);

function build() {
  process.exit(1);
}

if (!apps.has(app)) build();

const previous = process.env.VERCEL_GIT_PREVIOUS_SHA ?? "";
if (!/^[0-9a-f]{7,40}$/i.test(previous)) build();

const root = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
if (root.status !== 0) build();
const cwd = root.stdout.trim();

const known = spawnSync("git", ["cat-file", "-e", `${previous}^{commit}`], { cwd, stdio: "ignore" });
if (known.status !== 0) build();

const diff = spawnSync(
  "git",
  [
    "diff",
    "--quiet",
    previous,
    "HEAD",
    "--",
    app,
    "packages",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "package.json",
  ],
  { cwd, stdio: "ignore" },
);

if (diff.status === 0) process.exit(0);
process.exit(1);
