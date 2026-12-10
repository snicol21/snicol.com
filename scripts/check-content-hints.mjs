// The content production build must answer /blog with Accept-CH and without Critical-CH.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = "43219";
const origin = `http://127.0.0.1:${port}`;
const paths = ["/blog", "/blog/big-o-notation"];
const databaseName = "payload_content_hints";

function command(bin, args, env = process.env) {
  return spawnSync(bin, args, { cwd: root, stdio: "inherit", env });
}

function usePostgresBin() {
  const rootDir = "/usr/lib/postgresql";
  if (!existsSync(rootDir)) return;
  const versions = readdirSync(rootDir).sort();
  const latest = versions.at(-1);
  if (!latest) return;
  const bin = `${rootDir}/${latest}/bin`;
  if (!process.env.PATH?.split(":").includes(bin)) process.env.PATH = `${bin}:${process.env.PATH ?? ""}`;
}

function assertLocalDatabase(url) {
  const host = new URL(url).hostname;
  assert.ok(host === "127.0.0.1" || host === "localhost", `content hint check refuses host ${host}`);
}

function psql(args, env = process.env) {
  return spawnSync("psql", args, { encoding: "utf8", env });
}

function ensureDatabase() {
  if (!process.env.PAYLOAD_SECRET) {
    process.env.PAYLOAD_SECRET = "test-only-payload-secret-not-for-production";
  }
  if (process.env.DATABASE_URL) {
    assertLocalDatabase(process.env.DATABASE_URL);
    process.env.DATABASE_URL_UNPOOLED ??= process.env.DATABASE_URL;
    return;
  }

  const ciAdmin = "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_test";
  const ciProbe = psql([ciAdmin, "-tAc", "SELECT 1"]);
  if (ciProbe.status === 0) {
    const listed = psql([
      ciAdmin,
      "-tAc",
      `SELECT 1 FROM pg_database WHERE datname = '${databaseName}'`,
    ]);
    if (!listed.stdout?.includes("1")) {
      assert.equal(psql([ciAdmin, "-c", `CREATE DATABASE ${databaseName}`]).status, 0, "createdb failed");
    }
    process.env.DATABASE_URL = `postgresql://payload:payload_local_test@127.0.0.1:5432/${databaseName}`;
    process.env.DATABASE_URL_UNPOOLED = process.env.DATABASE_URL;
    return;
  }

  usePostgresBin();
  const trustPort = "54329";
  const ready = spawnSync("pg_isready", ["-h", "127.0.0.1", "-p", trustPort], { encoding: "utf8" });
  if (ready.status !== 0) {
    const data = "/tmp/snicol-content-hints-pg";
    mkdirSync(data, { recursive: true });
    if (!existsSync(`${data}/PG_VERSION`)) {
      assert.equal(
        command("initdb", ["-D", data, "-U", "payload", "--auth=trust", "--no-instructions"]).status,
        0,
        "initdb failed",
      );
    }
    assert.equal(
      command("pg_ctl", ["-D", data, "-l", `${data}/log`, "-o", `-p ${trustPort} -k /tmp`, "start"]).status,
      0,
      "pg_ctl start failed",
    );
  }
  const listed = psql([
    "-h",
    "127.0.0.1",
    "-p",
    trustPort,
    "-U",
    "payload",
    "-d",
    "postgres",
    "-tAc",
    `SELECT 1 FROM pg_database WHERE datname = '${databaseName}'`,
  ]);
  if (!listed.stdout?.includes("1")) {
    assert.equal(
      command("createdb", ["-h", "127.0.0.1", "-p", trustPort, "-U", "payload", databaseName]).status,
      0,
      "createdb failed",
    );
  }
  process.env.DATABASE_URL = `postgresql://payload@127.0.0.1:${trustPort}/${databaseName}`;
  process.env.DATABASE_URL_UNPOOLED = process.env.DATABASE_URL;
}

function headerValue(headers, name) {
  const wanted = name.toLowerCase();
  for (const [key, value] of headers) {
    if (key.toLowerCase() === wanted) return value;
  }
  return null;
}

function assertHints(label, headers) {
  const critical = headerValue(headers, "critical-ch");
  assert.equal(critical, null, `${label} sent critical-ch: ${critical}`);
  const accept = headerValue(headers, "accept-ch") ?? "";
  assert.match(accept, /sec-ch-prefers-color-scheme/i, `${label} accept-ch is ${accept || "missing"}`);
}

function readManifest() {
  const manifestPath = resolve(root, "apps/content/.next/routes-manifest.json");
  const parsed = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.ok(parsed && typeof parsed === "object" && Array.isArray(parsed.headers), "routes manifest has no headers");
  let accept = false;
  let vary = false;
  for (const rule of parsed.headers) {
    assert.ok(rule && typeof rule === "object" && Array.isArray(rule.headers), "header rule is missing headers");
    for (const header of rule.headers) {
      assert.equal(typeof header?.key, "string", "header key is missing");
      assert.notEqual(header.key.toLowerCase(), "critical-ch", `${rule.source ?? "rule"} still lists critical-ch`);
      if (typeof header.value !== "string" || !/sec-ch-prefers-color-scheme/i.test(header.value)) continue;
      if (header.key.toLowerCase() === "accept-ch") accept = true;
      if (header.key.toLowerCase() === "vary") vary = true;
    }
  }
  assert.equal(accept, true, "built routes manifest dropped Accept-CH");
  assert.equal(vary, true, "built routes manifest dropped Vary");
}

async function stop(child) {
  if (!child.pid || child.exitCode !== null) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    child.kill("SIGTERM");
  }
  const exited = await new Promise((resolveExit) => {
    const timer = setTimeout(() => resolveExit(false), 8000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolveExit(true);
    });
  });
  if (!exited) {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      child.kill("SIGKILL");
    }
  }
}

ensureDatabase();
assert.equal(command("pnpm", ["--filter", "content", "build"]).status, 0, "content build failed");
readManifest();

const child = spawn("pnpm", ["--filter", "content", "exec", "next", "start", "-p", port], {
  cwd: root,
  detached: true,
  env: process.env,
  stdio: ["ignore", "inherit", "inherit"],
});

try {
  const deadline = Date.now() + 90000;
  let last = "no response";
  let ready = false;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`content server exited ${child.exitCode}`);
    try {
      const response = await fetch(new URL("/blog", origin), { redirect: "manual" });
      if (response.status === 200) {
        ready = true;
        break;
      }
      last = String(response.status);
    } catch (error) {
      last = error instanceof Error ? error.message : "fetch failed";
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  }
  assert.equal(ready, true, `/blog did not return 200 (${last})`);

  for (const path of paths) {
    const response = await fetch(new URL(path, origin), { redirect: "manual" });
    console.log(`${path} ${response.status}`);
    assertHints(path, response.headers);
    if (path === "/blog") assert.equal(response.status, 200, `/blog returned ${response.status}`);
  }
} finally {
  await stop(child);
}

console.log("check:content-hints passed");
