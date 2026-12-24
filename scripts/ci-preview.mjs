#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtimeDir = resolve(root, ".verify-snicol", "runtime", "ci-preview");
const statePath = resolve(runtimeDir, "state.json");
const ports = {
  home: 43100,
  portfolio: 43101,
  proxy: 43102,
  design: 43103,
  content: 43104,
};
const origin = `http://127.0.0.1:${ports.proxy}`;
const password = "throwaway-local-only";

function previewEnv() {
  return {
    HEADER_ORIGIN: origin,
    NAV_PHASE2_ORIGIN: `http://127.0.0.1:${ports.home}`,
    NAV_PHASE3_ORIGIN: origin,
    NAV_ROW209_ORIGIN: origin,
    SESSION_SHELL_ORIGIN: origin,
    SESSION_SHELL_CONTENT_ORIGIN: origin,
    SESSION_SHELL_PASSWORD: password,
    DRAWER_ORIGIN: origin,
    SNICOL_SERVER_MODE: "production",
  };
}

function alive(pid) {
  try {
    process.kill(-pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitForExit(pid, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (alive(pid) && Date.now() < deadline) {
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  return !alive(pid);
}

async function stopProcesses(processes) {
  for (const processInfo of [...processes].reverse()) {
    if (alive(processInfo.pid)) process.kill(-processInfo.pid, "SIGTERM");
  }
  for (const processInfo of [...processes].reverse()) {
    if (alive(processInfo.pid) && !(await waitForExit(processInfo.pid, 5000))) {
      process.kill(-processInfo.pid, "SIGKILL");
    }
  }
}

function start(name, command, args, env = {}) {
  const child = spawn(command, args, {
    cwd: root,
    detached: true,
    env: { ...process.env, ...env },
    stdio: "ignore",
  });
  child.unref();
  assert(child.pid, `Failed to start ${name}`);
  return { name, pid: child.pid };
}

async function waitForHttp(url) {
  const deadline = Date.now() + 60000;
  let last = "down";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status === 200) return;
      last = String(response.status);
    } catch (error) {
      last = error instanceof Error ? error.name : "error";
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 200));
  }
  throw new Error(`${url} did not answer (${last})`);
}

function writeGithubEnv(values) {
  const githubEnv = process.env.GITHUB_ENV;
  if (!githubEnv) return;
  appendFileSync(githubEnv, `${Object.entries(values).map(([key, value]) => `${key}=${value}`).join("\n")}\n`);
}

function ensureEnvFiles() {
  const secret = process.env.SNICOL_AUTH_SECRET;
  assert.ok(secret && secret.length >= 64, "SNICOL_AUTH_SECRET must be set for the shared preview");
  const databaseUrl = process.env.DATABASE_URL;
  assert.ok(databaseUrl, "DATABASE_URL must be set for the shared preview");
  const homeEnv = resolve(root, "apps/home/.env.local");
  const contentEnv = resolve(root, "apps/content/.env.local");
  if (!existsSync(homeEnv)) {
    writeFileSync(homeEnv, `SNICOL_AUTH_SECRET=${secret}\nCONTENT_ORIGIN=http://127.0.0.1:${ports.content}\n`, { mode: 0o600 });
  }
  if (!existsSync(contentEnv)) {
    writeFileSync(
      contentEnv,
      [
        `DATABASE_URL=${databaseUrl}`,
        `DATABASE_URL_UNPOOLED=${process.env.DATABASE_URL_UNPOOLED ?? databaseUrl}`,
        `PAYLOAD_SECRET=${process.env.PAYLOAD_SECRET ?? "ci-payload-secret-for-tests-only"}`,
        `SNICOL_AUTH_SECRET=${secret}`,
        "",
      ].join("\n"),
      { mode: 0o600 },
    );
  }
}

async function startPreview() {
  for (const app of ["home", "portfolio", "design", "content"]) {
    assert.equal(existsSync(resolve(root, "apps", app, ".next/BUILD_ID")), true, `${app} is not built`);
  }
  if (existsSync(statePath)) await stopPreview();
  mkdirSync(runtimeDir, { recursive: true });
  ensureEnvFiles();
  const processes = [];
  try {
    processes.push(
      start("home", "pnpm", ["--filter", "home", "exec", "next", "start", "-p", String(ports.home)], {
        CONTENT_ORIGIN: `http://127.0.0.1:${ports.content}`,
        SNICOL_CONTENT_PORT: String(ports.content),
      }),
    );
    processes.push(start("portfolio", "pnpm", ["--filter", "portfolio", "exec", "next", "start", "-p", String(ports.portfolio)]));
    processes.push(start("design", "pnpm", ["--filter", "design", "exec", "next", "start", "-p", String(ports.design)]));
    processes.push(start("content", "pnpm", ["--filter", "content", "exec", "next", "start", "-p", String(ports.content)]));
    processes.push(
      start("proxy", "node", ["scripts/proxy.mjs"], {
        HOME_PORT: String(ports.home),
        PORTFOLIO_PORT: String(ports.portfolio),
        DESIGN_PORT: String(ports.design),
        CONTENT_PORT: String(ports.content),
        PROXY_PORT: String(ports.proxy),
      }),
    );
    writeFileSync(statePath, `${JSON.stringify({ ports, processes }, null, 2)}\n`);
    await waitForHttp(`http://127.0.0.1:${ports.home}/`);
    await waitForHttp(`http://127.0.0.1:${ports.portfolio}/portfolio`);
    await waitForHttp(`http://127.0.0.1:${ports.design}/design`);
    await waitForHttp(`http://127.0.0.1:${ports.content}/blog`);
    await waitForHttp(`${origin}/`);
    const values = previewEnv();
    writeGithubEnv(values);
    console.log(`ci preview ready ${origin}`);
  } catch (error) {
    await stopProcesses(processes);
    rmSync(runtimeDir, { recursive: true, force: true });
    throw error;
  }
}

async function stopPreview() {
  if (!existsSync(statePath)) {
    console.log("ci preview is not running");
    return;
  }
  const state = JSON.parse(readFileSync(statePath, "utf8"));
  await stopProcesses(state.processes ?? []);
  rmSync(runtimeDir, { recursive: true, force: true });
  console.log("ci preview stopped");
}

const command = process.argv[2];
if (command === "start") await startPreview();
else if (command === "stop") await stopPreview();
else throw new Error("Usage: ci-preview.mjs <start|stop>");
