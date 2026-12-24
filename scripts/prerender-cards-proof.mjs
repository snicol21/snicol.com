// Playwright's own CDP client blocks Speculation Rules prerender. Chrome reports
// PrerenderingDisabledByDevTools and only prefetches. This script launches Chrome
// and attaches with tab targets, then allows prerendering, so a prerender can finish.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";

const origin = process.env.PROOF_ORIGIN ?? "http://127.0.0.1:3010";
const measure = process.env.PROOF_MEASURE === "1";
const runs = Number(process.env.PROOF_RUNS ?? 6);
const chromePath = process.env.PROOF_CHROME ?? chromium.executablePath();

const publicCards = ["/blog", "/til", "/portfolio", "/design", "/cli", "/about", "/now", "/uses", "/resume"];
const privatePaths = ["/login", "/cms", "/admin", "/notes", "/journal"];
const analyticsPattern = /analytics|gtag|insights|posthog|plausible|segment\.|\/_vercel\/insights|va\.vercel/;

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return Math.round(((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2);
}

function summarize(values) {
  if (values.length === 0) return "n/a";
  return `${median(values)} (${Math.min(...values)}-${Math.max(...values)}) n=${values.length}`;
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.waiters = new Map();
    this.events = [];
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data.toString());
      if (message.id && this.waiters.has(message.id)) {
        this.waiters.get(message.id)(message);
        this.waiters.delete(message.id);
      } else if (message.method) this.events.push(message);
    });
  }

  send(method, params = {}, sessionId) {
    const id = ++this.seq;
    return new Promise((resolve) => {
      this.waiters.set(id, resolve);
      const payload = { id, method, params };
      if (sessionId) payload.sessionId = sessionId;
      this.ws.send(JSON.stringify(payload));
    });
  }

  async evaluate(sessionId, expression) {
    const response = await this.send("Runtime.evaluate", { expression, returnByValue: true }, sessionId);
    if (response.error) return { error: response.error.message };
    return response.result?.result?.value;
  }
}

async function launchChrome(url) {
  const profile = `/tmp/prerender-profile-${process.pid}`;
  rmSync(profile, { recursive: true, force: true });
  const proc = spawn(
    chromePath,
    [
      "--remote-debugging-port=9223",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-dev-shm-usage",
      "--window-size=1280,800",
      url,
    ],
    { stdio: "ignore" },
  );
  let version;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      version = await fetch("http://127.0.0.1:9223/json/version").then((response) => response.json());
      break;
    } catch {
      await sleep(150);
    }
  }
  if (!version) throw new Error("Chrome did not open a debugging port");
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
  return { proc, ws, profile, cdp: new Cdp(ws) };
}

async function connectPage(cdp) {
  await cdp.send("Target.setDiscoverTargets", { discover: true, filter: [{ type: "tab" }, { type: "page" }] });
  await sleep(700);
  const tab = cdp.events.map((event) => event.params?.targetInfo).find((info) => info?.type === "tab");
  assert.ok(tab, "no tab target");
  const tabSession = (await cdp.send("Target.attachToTarget", { targetId: tab.targetId, flatten: true })).result.sessionId;
  await cdp.send(
    "Target.setAutoAttach",
    { autoAttach: true, waitForDebuggerOnStart: false, flatten: true },
    tabSession,
  );
  await sleep(800);
  const home = cdp.events.find(
    (event) => event.method === "Target.attachedToTarget" && event.params.targetInfo.type === "page" && event.params.targetInfo.url.startsWith(origin),
  );
  assert.ok(home, "no page target");
  const sessionId = home.params.sessionId;
  const allowed = await cdp.send("Page.setPrerenderingAllowed", { isAllowed: true }, sessionId);
  assert.equal(allowed.error, undefined, "Page.setPrerenderingAllowed failed");
  await cdp.send("Runtime.enable", {}, sessionId);
  await cdp.send("Preload.enable", {}, sessionId);
  return { sessionId, targetId: home.params.targetInfo.targetId };
}

function statuses(cdp) {
  return cdp.events
    .filter((event) => event.method === "Preload.prerenderStatusUpdated")
    .map((event) => ({ url: event.params.key.url, status: event.params.status }));
}

async function hover(cdp, sessionId, path) {
  const point = await cdp.evaluate(
    sessionId,
    `(() => { const link = document.querySelector('a.directory-link[href="${path}"]'); if (!link) return null; link.scrollIntoView({block:'center'}); const rect = link.getBoundingClientRect(); return { x: rect.x + 20, y: rect.y + 20 }; })()`,
  );
  assert.ok(point, path);
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x, y: point.y }, sessionId);
  return point;
}

async function readActivated(cdp, sessionId) {
  return cdp.evaluate(
    sessionId,
    `(() => { const timing = performance.getEntriesByType('navigation')[0]; const paint = performance.getEntriesByType('paint').find((entry) => entry.name === 'first-contentful-paint'); return { href: location.pathname, activationStart: timing ? timing.activationStart : 0, timeOrigin: performance.timeOrigin, fcp: paint ? paint.startTime : null, prerendering: document.prerendering === true, navigating: document.documentElement.getAttribute('data-navigating'), status: (document.querySelector('.site-shell-status') || {}).textContent || '', marked: document.querySelectorAll('[data-ack],[data-pending]').length }; })()`,
  );
}

async function prerenderTargetState(cdp) {
  const info = [...cdp.events].reverse().map((event) => event.params?.targetInfo).find((target) => target?.subtype === "prerender");
  assert.ok(info, "no prerender target");
  const attached = await cdp.send("Target.attachToTarget", { targetId: info.targetId, flatten: true });
  const sessionId = attached.result.sessionId;
  await cdp.send("Runtime.enable", {}, sessionId);
  const state = await cdp.evaluate(
    sessionId,
    `(() => ({ href: location.pathname, prerendering: document.prerendering === true, visibility: document.visibilityState, navigating: document.documentElement.getAttribute('data-navigating'), status: (document.querySelector('.site-shell-status') || {}).textContent || '', marked: document.querySelectorAll('[data-ack],[data-pending]').length, watched: performance.getEntriesByType('resource').map((entry) => entry.name).filter((name) => ${analyticsPattern}.test(name) || name.includes('/api/session')) }))()`,
  );
  return { sessionId, state };
}

async function closeChrome(proc, ws, profile) {
  proc.kill();
  ws.close();
  await sleep(200);
  rmSync(profile, { recursive: true, force: true });
}

async function oneHop(path) {
  const { proc, ws, profile, cdp } = await launchChrome(`${origin}/`);
  try {
    const { sessionId } = await connectPage(cdp);
    const before = statuses(cdp).length;
    const point = await hover(cdp, sessionId, path);
    await sleep(1800);
    const started = statuses(cdp).slice(before).filter((entry) => new URL(entry.url).pathname === path);
    await cdp.evaluate(
      sessionId,
      `document.addEventListener('click', (event) => { window.__clickEpoch = performance.timeOrigin + event.timeStamp; }, true)`,
    );
    await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: point.x, y: point.y, button: "left", clickCount: 1 }, sessionId);
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: point.x, y: point.y, button: "left", clickCount: 1 }, sessionId);
    const clickEpoch = await cdp.evaluate(sessionId, "window.__clickEpoch || 0");
    await sleep(1200);
    const activated = await readActivated(cdp, sessionId);
    const clickToFcp =
      activated && !activated.error && activated.fcp !== null && typeof clickEpoch === "number" && clickEpoch > 0
        ? Math.round(activated.timeOrigin + activated.fcp - clickEpoch)
        : null;
    return { path, started, clickToFcp, activated, clickEpoch };
  } finally {
    await closeChrome(proc, ws, profile);
  }
}

async function main() {
  const { proc, ws, profile, cdp } = await launchChrome(`${origin}/`);
  try {
    const { sessionId } = await connectPage(cdp);
    const rulesText = await cdp.evaluate(
      sessionId,
      `document.querySelector('script[type="speculationrules"]')?.textContent || ''`,
    );
    assert.equal(typeof rulesText, "string");
    assert.ok(rulesText.length > 0, "missing speculation rules");
    const rules = JSON.parse(rulesText);
    assert.equal(rules.prerender[0].eagerness, "moderate");
    assert.equal(rules.prerender[0].where.and[0].selector_matches, "a.directory-link");
    console.log(JSON.stringify({ rulesBytes: Buffer.byteLength(rulesText) }));

    await sleep(400);
    const candidates = (cdp.events.filter((event) => event.method === "Preload.preloadingAttemptSourcesUpdated").at(-1)?.params
      .preloadingAttemptSources ?? []).map((source) => new URL(source.key.url).pathname);
    console.log(JSON.stringify({ candidates }));
    for (const path of publicCards) assert.ok(candidates.includes(path), `${path} missing from candidates`);
    for (const path of privatePaths) assert.equal(candidates.includes(path), false, `${path} is a prerender candidate`);
    assert.equal(
      statuses(cdp).some((entry) => entry.status === "Running" || entry.status === "Ready"),
      false,
      "a prerender started before hover",
    );

    const beforeLogin = statuses(cdp).length;
    await hover(cdp, sessionId, "/about");
    await sleep(700);
    assert.equal(
      statuses(cdp).slice(beforeLogin).some((entry) => new URL(entry.url).pathname === "/login"),
      false,
      "login prerendered",
    );

    for (const path of ["/notes", "/journal", "/cms", "/admin", "/login?next=/notes"]) {
      const before = statuses(cdp).length;
      await cdp.evaluate(
        sessionId,
        `(() => { const link = document.createElement('a'); link.setAttribute('href', ${JSON.stringify(path)}); link.className = 'directory-link'; link.dataset.probe = 'true'; link.textContent = 'probe'; document.body.append(link); link.scrollIntoView({block:'center'}); })()`,
      );
      const point = await cdp.evaluate(
        sessionId,
        `(() => { const link = document.querySelector('[data-probe="true"]'); const rect = link.getBoundingClientRect(); return { x: rect.x + 8, y: rect.y + 8 }; })()`,
      );
      await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x, y: point.y }, sessionId);
      await sleep(500);
      const pathname = new URL(path, origin).pathname;
      assert.equal(
        statuses(cdp).slice(before).some((entry) => new URL(entry.url).pathname === pathname),
        false,
        `${path} prerendered`,
      );
      await cdp.evaluate(sessionId, `document.querySelectorAll('[data-probe]').forEach((node) => node.remove())`);
    }

    const beforeAbout = statuses(cdp).length;
    const aboutPoint = await hover(cdp, sessionId, "/about");
    await sleep(1800);
    const aboutStatuses = statuses(cdp).slice(beforeAbout).filter((entry) => new URL(entry.url).pathname === "/about");
    assert.ok(aboutStatuses.some((entry) => entry.status === "Ready"), "about prerender did not become ready");
    const hidden = await prerenderTargetState(cdp);
    console.log(JSON.stringify({ hidden: hidden.state }));
    assert.equal(hidden.state.href, "/about");
    assert.equal(hidden.state.prerendering, true);
    assert.equal(hidden.state.visibility, "hidden");
    assert.equal(hidden.state.navigating, null);
    assert.equal(hidden.state.status, "");
    assert.equal(hidden.state.marked, 0);
    assert.deepEqual(hidden.state.watched, []);

    await cdp.evaluate(
      sessionId,
      `document.addEventListener('click', (event) => { window.__clickEpoch = performance.timeOrigin + event.timeStamp; }, true)`,
    );
    await cdp.send(
      "Input.dispatchMouseEvent",
      { type: "mousePressed", x: aboutPoint.x, y: aboutPoint.y, button: "left", clickCount: 1 },
      sessionId,
    );
    await cdp.send(
      "Input.dispatchMouseEvent",
      { type: "mouseReleased", x: aboutPoint.x, y: aboutPoint.y, button: "left", clickCount: 1 },
      sessionId,
    );
    const clickEpoch = await cdp.evaluate(sessionId, "window.__clickEpoch || 0");
    await sleep(1000);
    const activated = await readActivated(cdp, sessionId);
    console.log(JSON.stringify({ activated, clickEpoch }));
    assert.equal(activated.href, "/about");
    assert.ok(activated.activationStart > 0, "about click did not activate the prerender");
    assert.equal(activated.prerendering, false);
    assert.equal(activated.navigating, null);
    assert.equal(activated.status, "");
    assert.equal(activated.marked, 0);
    if (typeof clickEpoch === "number" && clickEpoch > 0 && activated.fcp !== null) {
      console.log(JSON.stringify({ clickToFcp: Math.round(activated.timeOrigin + activated.fcp - clickEpoch) }));
    }
  } finally {
    await closeChrome(proc, ws, profile);
  }

  if (measure) {
    const hops = [];
    for (const path of ["/blog", "/portfolio", "/design", "/about"]) {
      const rows = [];
      for (let index = 0; index < runs; index += 1) rows.push(await oneHop(path));
      const hits = rows.filter((row) => row.activated && !row.activated.error && row.activated.activationStart > 0);
      hops.push({
        path,
        hitRate: `${hits.length}/${rows.length}`,
        clickToFcp: summarize(hits.map((row) => row.clickToFcp).filter((value) => value !== null)),
        cue: hits.filter((row) => row.activated.navigating !== null || row.activated.marked > 0).length,
        rows,
      });
    }
    console.log(JSON.stringify({ hops }, null, 2));
  }

  console.log("prerender proof ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
