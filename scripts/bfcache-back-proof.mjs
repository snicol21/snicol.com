import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.env.PROOF_ORIGIN ?? "http://127.0.0.1:3002";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function portfolioLink(page) {
  return page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Portfolio" });
}

function holdPortfolio(page) {
  let release = () => {};
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const handler = async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.isNavigationRequest() && request.resourceType() === "document" && url.pathname === "/portfolio") {
      await gate;
      await route.abort("aborted").catch(() => undefined);
      return;
    }
    await route.continue();
  };
  return {
    start: () => page.route("**/*", handler),
    stop: async () => {
      release();
      await sleep(30);
      await page.unroute("**/*", handler);
    },
  };
}

async function readCue(page) {
  return page.evaluate(() => {
    const main = document.querySelector(".site-shell-main");
    const status = document.querySelector(".site-shell-status");
    const marked = document.querySelector("[data-ack], [data-pending]");
    const timing = performance.getEntriesByType("navigation")[0];
    return {
      pathname: location.pathname,
      ack: marked instanceof Element ? marked.getAttribute("data-ack") : null,
      pending: marked instanceof Element ? marked.getAttribute("data-pending") : null,
      navigating: document.documentElement.getAttribute("data-navigating"),
      opacity: main instanceof Element ? getComputedStyle(main).opacity : null,
      status: status instanceof Element ? status.textContent : null,
      navigationType: timing ? timing.type : null,
      notRestoredReasons: timing ? timing.notRestoredReasons : null,
    };
  });
}

function assertCueCleared(cue, label) {
  assert.equal(cue.ack, null, `${label} data-ack`);
  assert.equal(cue.pending, null, `${label} data-pending`);
  assert.equal(cue.navigating, null, `${label} data-navigating`);
  assert.equal(cue.status, "", `${label} status`);
}

function assertClear(cue, label) {
  assertCueCleared(cue, label);
  assert.equal(cue.opacity, "1", `${label} main opacity`);
}

function watchConsole(page) {
  const rows = [];
  const shows = [];
  page.on("console", (message) => {
    const text = message.text();
    if (text.startsWith("CUE ")) rows.push(JSON.parse(text.slice(4)));
    if (text.startsWith("SHOW ")) shows.push(JSON.parse(text.slice(5)));
  });
  return {
    rows,
    shows,
    reset() {
      rows.length = 0;
      shows.length = 0;
    },
    async wait(label, timeout = 4000) {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        const found = rows.find((row) => row.label === label);
        if (found) return found;
        await sleep(20);
      }
      throw new Error(`no ${label} sample ${JSON.stringify(rows)}`);
    },
  };
}

async function installProbe(page) {
  await page.evaluate(() => {
    const sample = (label) => {
      const main = document.querySelector(".site-shell-main");
      const status = document.querySelector(".site-shell-status");
      const marked = document.querySelector("[data-ack], [data-pending]");
      console.log(
        "CUE " +
          JSON.stringify({
            label,
            t: Date.now(),
            ack: marked instanceof Element ? marked.getAttribute("data-ack") : null,
            pending: marked instanceof Element ? marked.getAttribute("data-pending") : null,
            navigating: document.documentElement.getAttribute("data-navigating"),
            opacity: main instanceof Element ? getComputedStyle(main).opacity : null,
            status: status instanceof Element ? status.textContent : null,
            visibility: document.visibilityState,
          }),
      );
    };
    const channel = new BroadcastChannel("nav-proof");
    channel.onmessage = (event) => {
      if (event.data === "sample") {
        sample("sample");
        return;
      }
      if (event.data === "stop") window.stop();
      if (event.data === "hide" || event.data === "show") {
        const state = event.data === "hide" ? "hidden" : "visible";
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
        document.dispatchEvent(new Event("visibilitychange"));
      }
      if (event.data === "pageshow") {
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      }
      sample(String(event.data));
      if (event.data === "pageshow" || event.data === "show") {
        window.setTimeout(() => sample(`${event.data}-settled`), 400);
      }
    };
    const watch = window.setInterval(() => {
      if (document.documentElement.getAttribute("data-navigating") !== "true") return;
      window.clearInterval(watch);
      sample("shown");
    }, 16);
  });
}

// A held document load makes page.evaluate wait, so a second same-origin page
// posts stop, hide, show, and pageshow into the page that still owns the cue.
async function send(side, data) {
  await side.evaluate((value) => {
    new BroadcastChannel("nav-proof").postMessage(value);
  }, data);
}

const browser = await chromium.launch();

try {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const side = await context.newPage();
  await side.goto(`${origin}/`, { waitUntil: "domcontentloaded" });
  const session = await context.newCDPSession(page);
  const blocked = [];
  session.on("Page.backForwardCacheNotUsed", (event) => {
    blocked.push(event.notRestoredExplanations);
  });
  await session.send("Page.enable");
  const log = watchConsole(page);

  const home = await page.goto(`${origin}/`, { waitUntil: "load" });
  const cacheControl = home?.headers()["cache-control"] ?? "";
  await page.evaluate(() => {
    window.addEventListener("pageshow", (event) => {
      console.log("SHOW " + JSON.stringify({ persisted: event.persisted === true }));
    });
  });
  await portfolioLink(page).click();
  await page.waitForURL((url) => new URL(url).pathname === "/portfolio");
  await page.goBack({ waitUntil: "load" });
  await page.waitForURL((url) => new URL(url).pathname === "/");
  const restored = await readCue(page);
  assert.equal(restored.pathname, "/", "back returns home");
  assertClear(restored, "restored home");
  const pageshow = log.shows.map((row) => ({ ...row }));
  const bfcacheBlocked = blocked.map((row) => row);
  const persisted = pageshow.some((row) => row.persisted === true);

  let persistedProof = persisted ? "bfcache pageshow" : null;
  let persistedSamples = null;
  if (!persisted) {
    log.reset();
    await page.goto(`${origin}/`, { waitUntil: "load" });
    await installProbe(page);
    const hold = holdPortfolio(page);
    await hold.start();
    await portfolioLink(page).click({ noWaitAfter: true });
    const shown = await log.wait("shown");
    assert.equal(shown.ack, "true", "held hop acknowledges");
    assert.equal(shown.pending, "true", "held hop marks pending");
    assert.equal(shown.navigating, "true", "held hop dims");
    assert.equal(shown.status, "Loading Portfolio", "held hop status");
    await send(side, "pageshow");
    const cleared = await log.wait("pageshow");
    const settled = await log.wait("pageshow-settled");
    assertCueCleared(cleared, "dispatched pageshow");
    assert.equal(settled.opacity, "1", "dispatched pageshow opacity settles");
    persistedSamples = { shown, cleared, settled };
    await send(side, "stop");
    await hold.stop();
    persistedProof = "dispatched PageTransitionEvent";
  }

  log.reset();
  await page.goto(`${origin}/`, { waitUntil: "load" });
  await installProbe(page);
  const hold = holdPortfolio(page);
  await hold.start();
  await portfolioLink(page).click({ noWaitAfter: true });
  const shown = await log.wait("shown");
  assert.equal(shown.navigating, "true", "visibility hop shows the cue");
  await sleep(500);
  await send(side, "sample");
  const dimmed = await log.wait("sample");
  assert.equal(dimmed.navigating, "true", "the cue stays up while the hop is held");
  assert.ok(Number(dimmed.opacity) < 1, `main dims while held, opacity ${dimmed.opacity}`);
  await send(side, "stop");
  const stopped = await log.wait("stop");
  assert.equal(stopped.ack, "true", "window.stop leaves the acknowledgement");
  assert.equal(stopped.pending, "true", "window.stop leaves pending");
  assert.equal(stopped.navigating, "true", "window.stop leaves the cue");
  assert.equal(stopped.status, "Loading Portfolio", "window.stop leaves the status");
  await send(side, "hide");
  const hidden = await log.wait("hide");
  assert.equal(hidden.visibility, "hidden", "tab is hidden");
  assert.equal(hidden.ack, "true", "hidden leaves the acknowledgement");
  assert.equal(hidden.pending, "true", "hidden leaves pending");
  assert.equal(hidden.navigating, "true", "hidden leaves the cue");
  assert.equal(hidden.status, "Loading Portfolio", "hidden leaves the status");
  await send(side, "show");
  const visible = await log.wait("show");
  const settled = await log.wait("show-settled");
  assertCueCleared(visible, "visible tab");
  assert.equal(settled.opacity, "1", "visible tab opacity settles");
  assert.ok(visible.t - shown.t < 8000, `cue cleared ${visible.t - shown.t}ms after it showed`);
  await hold.stop();

  console.log(
    JSON.stringify(
      {
        cacheControl,
        bfcache: {
          persisted,
          navigationType: restored.navigationType,
          pageshow,
          notRestoredReasons: restored.notRestoredReasons,
          cdp: bfcacheBlocked,
          proof: persistedProof,
          dispatched: persistedSamples,
          restored: {
            ack: restored.ack,
            pending: restored.pending,
            navigating: restored.navigating,
            opacity: restored.opacity,
            status: restored.status,
          },
        },
        visibility: {
          emulation: "visibilityState then visibilitychange",
          shownAt: shown.t,
          clearedAt: visible.t,
          clearedAfterShownMs: visible.t - shown.t,
          dimmed,
          stopped,
          hidden,
          visible,
          settled,
        },
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
