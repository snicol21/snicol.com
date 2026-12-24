import http from "node:http";
import proxy from "http-proxy";
import { familyStoryRedirectLocation } from "./family-redirect.mjs";
import { isPrivateCachePath, privateCacheControl } from "./private-cache.mjs";
import { owner, routes } from "./routes.mjs";

function port(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} must be an integer from 1 to 65535`);
  }
  return value;
}

const ports = {
  proxy: port("PROXY_PORT", 3002),
};
for (const route of routes) {
  ports[route.name] = port(`${route.name.toUpperCase()}_PORT`, route.port);
}

const gateway = proxy.createProxyServer({ ws: true });
gateway.on("error", (error, _request, response) => {
  console.error("Proxy upstream error:", error);
  if (response instanceof http.ServerResponse) {
    if (!response.headersSent) {
      response.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
    }
    response.end("Upstream unavailable");
  } else {
    response?.destroy();
  }
});

const target = (request) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  return `http://localhost:${ports[owner(pathname).name]}`;
};

// Next dev replaces a document's Cache-Control with "no-store" after the app
// sets "private, no-store". Put both directives back on the gateway response.
gateway.on("proxyRes", (proxyRes, request) => {
  const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
  if (!isPrivateCachePath(pathname)) return;
  proxyRes.headers["cache-control"] = privateCacheControl;
  proxyRes.headers["x-robots-tag"] = "noindex";
});

const server = http.createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const familyLocation = familyStoryRedirectLocation(url.pathname, url.search);
  if (familyLocation) {
    response.writeHead(308, { Location: familyLocation });
    response.end();
    return;
  }
  gateway.web(request, response, { target: target(request) });
});
server.on("upgrade", (request, socket, head) => {
  gateway.ws(request, socket, head, { target: target(request) });
});
server.listen(ports.proxy, () => console.log(`Local gateway: http://localhost:${ports.proxy}`));
