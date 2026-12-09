import { pathToFileURL } from "node:url";

const defaultUrl = "http://localhost:3002/";

export function holdMilliseconds(value) {
  const ms = Number(value);
  if (!Number.isInteger(ms) || ms < 0 || ms > 60_000) {
    throw new Error("--ms must be an integer from 0 to 60000");
  }
  return ms;
}

function flag(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

export function holdCommand(ms = "<N>") {
  return `node scripts/hold-navigation.mjs --ms ${ms}`;
}

async function applyLatency(page, ms) {
  const client = await page.context().newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: ms,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  return client;
}

async function main() {
  const ms = holdMilliseconds(flag("--ms"));
  const url = flag("--url") ?? defaultUrl;
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: process.argv.includes("--headless") });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await applyLatency(page, ms);
  await page.goto(url, { waitUntil: "domcontentloaded" });
  console.log(`${holdCommand(ms)}`);
  console.log(`Chromium is open at ${url} with ${ms} ms of CDP network latency.`);
  console.log("Click a link. The next document is held for about that long. Close the window to stop.");
  await page.waitForEvent("close", { timeout: 0 }).catch(() => undefined);
  await browser.close();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
