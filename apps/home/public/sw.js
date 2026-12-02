const CACHE_NAME = "snicol-static-v1";
const OFFLINE_PATH = "/offline.html";
const CLEAR_CACHES = "snicol-clear-caches";
const PRIVATE_ROOTS = ["/cms", "/admin", "/login", "/logout", "/api", "/notes", "/journal", "/auth", "/session"];
const SENSITIVE_HEADERS = ["authorization", "cookie", "proxy-authorization"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.add(rootRequest(OFFLINE_PATH))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== CLEAR_CACHES) return;
  const port = event.ports && event.ports[0];
  event.waitUntil(
    clearAllCaches().then(() => {
      if (port) port.postMessage({ cleared: true });
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const navigation = request.mode === "navigate";
  if (hasSensitiveHeader(request) || isPrivateRequest(url, request)) {
    if (navigation) event.respondWith(networkNavigation(request));
    return;
  }
  if (isImmutableAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (navigation) event.respondWith(networkNavigation(request));
});

function rootRequest(pathname) {
  return new Request(new URL(pathname, self.location.href), { cache: "reload" });
}

function hasSensitiveHeader(request) {
  return SENSITIVE_HEADERS.some((name) => request.headers.has(name));
}

function isPrivatePath(pathname) {
  const path = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  for (const root of PRIVATE_ROOTS) {
    if (path === root || path.startsWith(`${root}/`)) return true;
  }
  if (!path.includes("/_next/data/")) return false;
  return PRIVATE_ROOTS.some((root) => path.endsWith(`${root}.json`) || path.endsWith(`${root}.rsc`) || path.includes(`${root}/`));
}

function isPrivateRequest(url, request) {
  if (isPrivatePath(url.pathname)) return true;
  const nextUrl = request.headers.get("next-url");
  if (!nextUrl) return false;
  const pathname = nextUrl.split("?")[0] || "/";
  return isPrivatePath(pathname.startsWith("/") ? pathname : `/${pathname}`);
}

function isImmutableAsset(pathname) {
  return pathname.includes("/_next/static/") || pathname === "/icons" || pathname.startsWith("/icons/");
}

function canStore(response) {
  if (!response || response.status !== 200) return false;
  if (response.type === "opaque" || response.type === "opaqueredirect" || response.type === "error") return false;
  const control = response.headers.get("cache-control") || "";
  return !/\b(?:no-store|private)\b/i.test(control);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (canStore(response)) await cache.put(request, response.clone());
  return response;
}

async function networkNavigation(request) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(CACHE_NAME);
    const offline = await cache.match(rootRequest(OFFLINE_PATH));
    if (offline) return offline;
    return new Response("You are offline. Reconnect, then reload Snicol.", {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
}

function clearAllCaches() {
  return caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))));
}
