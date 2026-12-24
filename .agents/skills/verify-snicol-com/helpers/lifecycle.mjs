#!/usr/bin/env node

import assert from "node:assert/strict";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const runId = process.env.SNICOL_VERIFY_RUN_ID ?? "manual";
assert.match(runId, /^[a-zA-Z0-9._-]+$/, "SNICOL_VERIFY_RUN_ID contains unsupported characters");

const runtimeDir = resolve(root, ".verify-snicol", "runtime", runId);
const statePath = resolve(runtimeDir, "state.json");
const ports = {
  home: readPort("SNICOL_HOME_PORT", 43100),
  portfolio: readPort("SNICOL_PORTFOLIO_PORT", 43101),
  proxy: readPort("SNICOL_PROXY_PORT", 43102),
  design: readPort("SNICOL_DESIGN_PORT", 43103),
  content: readPort("SNICOL_CONTENT_PORT", 43104),
};
const portfolioMode = process.env.SNICOL_PORTFOLIO_MODE ?? "development";
assert(
  portfolioMode === "development" || portfolioMode === "production",
  'SNICOL_PORTFOLIO_MODE must be "development" or "production"',
);
const serverMode = process.env.SNICOL_SERVER_MODE ?? (process.env.CI === "true" ? "production" : "development");
assert(
  serverMode === "development" || serverMode === "production",
  'SNICOL_SERVER_MODE must be "development" or "production"',
);

function nextCommand(app) {
  if (app === "portfolio" && portfolioMode === "production") return "start";
  if (serverMode !== "production") return "dev";
  assert.equal(existsSync(resolve(root, "apps", app, ".next/BUILD_ID")), true, `${app} production server needs a build`);
  return "start";
}

function readPort(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  assert(Number.isInteger(value) && value > 0 && value <= 65535, `${name} must be an integer from 1 to 65535`);
  return value;
}

function readState() {
  return JSON.parse(readFileSync(statePath, "utf8"));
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
    if (alive(processInfo.pid)) {
      process.kill(-processInfo.pid, "SIGTERM");
    }
  }
  for (const processInfo of [...processes].reverse()) {
    if (alive(processInfo.pid) && !(await waitForExit(processInfo.pid, 5000))) {
      process.kill(-processInfo.pid, "SIGKILL");
    }
  }
}

function start(name, command, args, env = {}) {
  const logPath = resolve(runtimeDir, `${name}.log`);
  const log = openSync(logPath, "a");
  const child = spawn(command, args, {
    cwd: root,
    detached: true,
    env: { ...process.env, ...env },
    stdio: ["ignore", log, log],
  });
  closeSync(log);
  child.unref();
  assert(child.pid, `Failed to start ${name}`);
  return { name, pid: child.pid, logPath };
}

async function fetchText(url) {
  const response = await fetch(url);
  assert.equal(response.status, 200, `${url} returned ${response.status}`);
  return response.text();
}

function recentLog(processInfo) {
  try {
    const lines = readFileSync(processInfo.logPath, "utf8").trim().split("\n").slice(-30);
    return `\n--- ${processInfo.name} log ---\n${lines.join("\n")}`;
  } catch {
    return "";
  }
}

async function inspect(state) {
  for (const processInfo of state.processes) {
    if (!alive(processInfo.pid)) {
      throw new Error(`${processInfo.name} process ${processInfo.pid} is not running${recentLog(processInfo)}`);
    }
  }
  const home = await fetchText(`http://127.0.0.1:${state.ports.home}/`);
  const portfolio = await fetchText(`http://127.0.0.1:${state.ports.portfolio}/portfolio`);
  const gateway = await fetchText(`http://127.0.0.1:${state.ports.proxy}/`);
  const design = await fetchText(`http://127.0.0.1:${state.ports.design}/design`);
  const content = await fetchText(`http://127.0.0.1:${state.ports.content}/blog`);
  assert.match(home, /I build design systems and front-end platforms at Mayo Clinic Platform\./);
  assert.match(portfolio, /Useful things, made with care\./);
  assert.match(gateway, /I build design systems and front-end platforms at Mayo Clinic Platform\./);
  assert.match(design, /The design catalog for @snicol\/ui/);
  assert.match(content, /<h1[^>]*>Blog<\/h1>/);
  return `healthy run=${state.runId} home=${state.ports.home} portfolio=${state.ports.portfolio} proxy=${state.ports.proxy} design=${state.ports.design} content=${state.ports.content}`;
}

async function waitUntilHealthy(state) {
  const deadline = Date.now() + 60000;
  let lastError;
  while (Date.now() < deadline) {
    try {
      return await inspect(state);
    } catch (error) {
      lastError = error;
      await new Promise((resolveWait) => setTimeout(resolveWait, 500));
    }
  }
  throw new Error(`Instance did not become healthy: ${lastError?.message}`);
}

async function launch() {
  if (readableStateExists()) {
    const existing = readState();
    if (existing.processes.some(({ pid }) => alive(pid))) {
      throw new Error(`Run ${runId} is already active. Use another SNICOL_VERIFY_RUN_ID or clean it up.`);
    }
    rmSync(runtimeDir, { recursive: true, force: true });
  }
  mkdirSync(runtimeDir, { recursive: true });
  const processes = [];
  const state = {
    runId,
    ports,
    portfolioMode,
    processes,
    launchedAt: new Date().toISOString(),
  };
  try {
    processes.push(start("home", "pnpm", ["--filter", "home", "exec", "next", nextCommand("home"), "-p", String(ports.home)], {
      CONTENT_ORIGIN: `http://127.0.0.1:${ports.content}`,
      SNICOL_CONTENT_PORT: String(ports.content),
    }));
    processes.push(start("portfolio", "pnpm", ["--filter", "portfolio", "exec", "next", nextCommand("portfolio"), "-p", String(ports.portfolio)]));
    processes.push(start("design", "pnpm", ["--filter", "design", "exec", "next", nextCommand("design"), "-p", String(ports.design)]));
    const migrated = spawnSync("pnpm", ["--filter", "content", "exec", "payload", "migrate"], {
      cwd: root,
      env: process.env,
      stdio: "inherit",
    });
    assert.equal(migrated.status, 0, "content payload migrate failed");
    processes.push(start("content", "pnpm", ["--filter", "content", "exec", "next", nextCommand("content"), "-p", String(ports.content)]));
    processes.push(start("proxy", "node", ["scripts/proxy.mjs"], {
      HOME_PORT: String(ports.home),
      PORTFOLIO_PORT: String(ports.portfolio),
      DESIGN_PORT: String(ports.design),
      CONTENT_PORT: String(ports.content),
      PROXY_PORT: String(ports.proxy),
    }));
    writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`);
    console.log(await waitUntilHealthy(state));
  } catch (error) {
    await stopProcesses(processes);
    rmSync(runtimeDir, { recursive: true, force: true });
    throw error;
  }
}

function readableStateExists() {
  try {
    readFileSync(statePath);
    return true;
  } catch {
    return false;
  }
}

async function doctor() {
  assert(readableStateExists(), `No runtime state for run ${runId}. Launch it first.`);
  console.log(await inspect(readState()));
}

async function cleanup() {
  if (!readableStateExists()) {
    console.log(`no runtime state for run=${runId}`);
    return;
  }
  const state = readState();
  await stopProcesses(state.processes);
  rmSync(runtimeDir, { recursive: true, force: true });
  console.log(`cleaned run=${runId}`);
}

const command = process.argv[2];
if (command === "launch") await launch();
else if (command === "doctor") await doctor();
else if (command === "cleanup") await cleanup();
else throw new Error("Usage: lifecycle.mjs <launch|doctor|cleanup>");
