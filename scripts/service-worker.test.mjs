import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createContext, runInContext } from "node:vm";

const source = await readFile(
  resolve(dirname(fileURLToPath(import.meta.url)), "../apps/home/public/sw.js"),
  "utf8",
);
const origin = "https://snicol.com";

const privateUrls = [
  `${origin}/cms`,
  `${origin}/cms/`,
  `${origin}/cms/collections/notes/create`,
  `${origin}/cms/api/notes`,
  `${origin}/cms/api/graphql`,
  `${origin}/admin`,
  `${origin}/admin/notes`,
  `${origin}/login`,
  `${origin}/login?next=%2Fadmin`,
  `${origin}/logout`,
  `${origin}/api`,
  `${origin}/api/session`,
  `${origin}/api/revalidate`,
  `${origin}/notes`,
  `${origin}/notes/hello`,
  `${origin}/journal`,
  `${origin}/journal/today`,
  `${origin}/auth/callback`,
  `${origin}/session`,
  `${origin}/_next/data/build/notes.json`,
  `${origin}/_next/data/build/journal/today.json`,
];

function requestUrl(request) {
  if (typeof request === "string") return new URL(request, `${origin}/sw.js`).href;
  if (request instanceof URL) return request.href;
  return request.url;
}

function makeRequest(url, { method = "GET", mode = "cors", headers = {} } = {}) {
  return { url, method, mode, headers: new Headers(headers) };
}

function createWorker() {
  const stores = new Map();
  const listeners = {};
  let fetchImpl = async (input) => htmlResponse(`network ${requestUrl(input)}`);
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const entries = stores.get(name);
      return {
        async match(request) {
          const found = entries.get(requestUrl(request));
          return found ? found.clone() : undefined;
        },
        async put(request, response) {
          entries.set(requestUrl(request), response.clone());
        },
        async add(request) {
          const response = await fetchImpl(request);
          if (!response.ok) throw new Error(`failed to precache ${requestUrl(request)}`);
          entries.set(requestUrl(request), response.clone());
        },
      };
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name) {
      return stores.delete(name);
    },
  };
  const self = {
    location: new URL(`${origin}/sw.js`),
    addEventListener(type, fn) {
      listeners[type] = [...(listeners[type] ?? []), fn];
    },
    skipWaiting() {
      return Promise.resolve();
    },
    clients: { claim: () => Promise.resolve() },
  };
  const context = createContext({
    self,
    caches,
    Response,
    Request,
    URL,
    Headers,
    Promise,
    fetch(input) {
      return fetchImpl(input);
    },
  });
  runInContext(source, context, { filename: "sw.js" });
  return {
    stores,
    setFetch(fn) {
      fetchImpl = fn;
    },
    async dispatch(type, event) {
      const waits = [];
      let responded;
      event.waitUntil = (promise) => {
        waits.push(promise);
      };
      event.respondWith = (promise) => {
        responded = promise;
      };
      for (const listener of listeners[type] ?? []) listener(event);
      await Promise.all(waits);
      return responded ? responded : undefined;
    },
    async bodies() {
      const found = [];
      for (const [name, entries] of stores) {
        for (const [url, response] of entries) {
          found.push({ name, url, body: await response.clone().text() });
        }
      }
      return found;
    },
  };
}

function htmlResponse(body, headers = {}) {
  return new Response(body, { status: 200, headers: { "content-type": "text/html; charset=utf-8", ...headers } });
}

async function boot() {
  const worker = createWorker();
  worker.setFetch(async (input) => {
    const url = requestUrl(input);
    if (url.endsWith("/offline.html")) return htmlResponse("OFFLINE-PAGE");
    return htmlResponse(`BODY ${url}`);
  });
  await worker.dispatch("install", {});
  await worker.dispatch("activate", {});
  return worker;
}

test("the service worker precaches only the offline page", async () => {
  const worker = await boot();
  const bodies = await worker.bodies();
  assert.deepEqual(
    bodies.map((entry) => entry.url),
    [`${origin}/offline.html`],
  );
  assert.equal(bodies[0].body, "OFFLINE-PAGE");
});

test("private, auth, notes, and journal responses are never stored", async () => {
  const worker = await boot();
  for (const url of privateUrls) {
    const marker = `PRIVATE ${url}`;
    worker.setFetch(async () => htmlResponse(marker));
    for (const mode of ["cors", "navigate"]) {
      const pending = await worker.dispatch("fetch", { request: makeRequest(url, { mode }) });
      if (pending) await pending;
      const stored = await worker.bodies();
      assert.equal(
        stored.some((entry) => entry.body === marker),
        false,
        `${mode} ${url}`,
      );
    }
  }
});

test("RSC and data fetches for private routes are not stored", async () => {
  const worker = await boot();
  const cases = [
    makeRequest(`${origin}/notes?_rsc=1`, { headers: { RSC: "1" } }),
    makeRequest(`${origin}/journal?_rsc=1`, { headers: { RSC: "1", "next-url": "/journal" } }),
    makeRequest(`${origin}/blog?_rsc=1`, { headers: { RSC: "1", "next-url": "/notes/hello" } }),
    makeRequest(`${origin}/_next/data/build/notes.json`),
    makeRequest(`${origin}/_next/data/build/cms/api/notes.json`),
  ];
  for (const request of cases) {
    const marker = `RSC ${request.url} ${request.headers.get("next-url") ?? ""}`;
    worker.setFetch(async () => htmlResponse(marker));
    const pending = await worker.dispatch("fetch", { request });
    if (pending) await pending;
    const stored = await worker.bodies();
    assert.equal(stored.some((entry) => entry.body === marker), false, request.url);
  }
});

test("cross-origin requests, including kindoo, family story, and leisel rose, are ignored", async () => {
  const worker = await boot();
  for (const url of ["https://kindoo.snicol.com/", "https://kindoo.snicol.com/notes", "https://family.snicol.com/", "https://leiselrose.com/", "https://cdn.example/app.js"]) {
    const marker = `CROSS ${url}`;
    worker.setFetch(async () => htmlResponse(marker));
    const pending = await worker.dispatch("fetch", { request: makeRequest(url, { mode: "navigate" }) });
    assert.equal(pending, undefined, url);
    const stored = await worker.bodies();
    assert.equal(stored.some((entry) => entry.body === marker), false, url);
  }
});

test("non-GET requests and credential headers are not stored", async () => {
  const worker = await boot();
  const cases = [
    makeRequest(`${origin}/cms`, { method: "POST" }),
    makeRequest(`${origin}/api/session`, { method: "POST" }),
    makeRequest(`${origin}/_next/static/chunks/app.js`, { headers: { authorization: "Bearer secret" } }),
    makeRequest(`${origin}/about`, { mode: "navigate", headers: { cookie: "snicol-session=secret" } }),
    makeRequest(`${origin}/icons/about-32.png`, { headers: { "proxy-authorization": "Basic secret" } }),
  ];
  for (const request of cases) {
    const marker = `SENSITIVE ${request.method} ${request.url}`;
    worker.setFetch(async () => htmlResponse(marker));
    const pending = await worker.dispatch("fetch", { request });
    if (pending) await pending;
    const stored = await worker.bodies();
    assert.equal(stored.some((entry) => entry.body === marker), false, `${request.method} ${request.url}`);
  }
});

test("navigations are network-first and do not keep a page copy", async () => {
  const worker = await boot();
  const marker = "PUBLIC-HOME";
  worker.setFetch(async () => htmlResponse(marker));
  const pending = await worker.dispatch("fetch", { request: makeRequest(`${origin}/`, { mode: "navigate" }) });
  const response = await pending;
  assert.equal(await response.text(), marker);
  const stored = await worker.bodies();
  assert.equal(stored.some((entry) => entry.body === marker), false);
  assert.equal(stored.some((entry) => entry.body === "OFFLINE-PAGE"), true);
});

test("a failed navigation returns the offline page and does not store the private URL", async () => {
  const worker = await boot();
  worker.setFetch(async (input) => {
    if (requestUrl(input).endsWith("/offline.html")) return htmlResponse("OFFLINE-PAGE");
    throw new Error("offline");
  });
  const pending = await worker.dispatch("fetch", {
    request: makeRequest(`${origin}/journal`, { mode: "navigate" }),
  });
  const response = await pending;
  assert.equal(await response.text(), "OFFLINE-PAGE");
  const stored = await worker.bodies();
  assert.deepEqual(stored.map((entry) => entry.url), [`${origin}/offline.html`]);
});

test("cache-first applies to hashed static files and /icons, not to notes paths", async () => {
  const worker = await boot();
  let fetches = 0;
  worker.setFetch(async (input) => {
    fetches += 1;
    return new Response(`asset ${requestUrl(input)}`, {
      status: 200,
      headers: { "content-type": "text/plain", "cache-control": "public, max-age=31536000, immutable" },
    });
  });
  const urls = [
    `${origin}/_next/static/chunks/app-abc.js`,
    `${origin}/portfolio/_next/static/chunks/app-abc.js`,
    `${origin}/design/_next/static/css/app.css`,
    `${origin}/content-static/_next/static/chunks/app-abc.js`,
    `${origin}/icons/notes-32.png`,
    `${origin}/icons/journal-96.webp`,
  ];
  for (const url of urls) {
    fetches = 0;
    const first = await worker.dispatch("fetch", { request: makeRequest(url) });
    assert.match(await (await first).text(), /asset/);
    const second = await worker.dispatch("fetch", { request: makeRequest(url) });
    assert.match(await (await second).text(), /asset/);
    assert.equal(fetches, 1, url);
  }
  const notes = `${origin}/notes`;
  worker.setFetch(async () => htmlResponse("NOTES-PAGE"));
  const pending = await worker.dispatch("fetch", { request: makeRequest(notes) });
  if (pending) await pending;
  const stored = await worker.bodies();
  assert.equal(stored.some((entry) => entry.url === notes || entry.body === "NOTES-PAGE"), false);
});

test("a no-store static response is not written to the cache", async () => {
  const worker = await boot();
  let fetches = 0;
  const url = `${origin}/_next/static/chunks/private.js`;
  worker.setFetch(async () => {
    fetches += 1;
    return new Response("no-store-body", { status: 200, headers: { "cache-control": "private, no-store" } });
  });
  await (await worker.dispatch("fetch", { request: makeRequest(url) }));
  await (await worker.dispatch("fetch", { request: makeRequest(url) }));
  assert.equal(fetches, 2);
  const stored = await worker.bodies();
  assert.equal(stored.some((entry) => entry.body === "no-store-body"), false);
});

test("sign-out clears every cache, including a planted private page", async () => {
  const worker = await boot();
  const cache = worker.stores.get("snicol-static-v1");
  cache.set(`${origin}/cms`, htmlResponse("PRIVATE-LEFTOVER"));
  cache.set(`${origin}/notes`, htmlResponse("NOTES-LEFTOVER"));
  let acked = false;
  await worker.dispatch("message", {
    data: { type: "snicol-clear-caches" },
    ports: [{ postMessage() { acked = true; } }],
  });
  assert.equal(acked, true);
  assert.equal(worker.stores.size, 0);
  const stored = await worker.bodies();
  assert.deepEqual(stored, []);
});
