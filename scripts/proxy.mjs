import http from "node:http";
import proxy from "http-proxy";
import { owner, redirectResponse } from "./routes.mjs";

function port(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} must be an integer from 1 to 65535`);
  }
  return value;
}

const ports = {
  home: port("HOME_PORT", 3000),
  portfolio: port("PORTFOLIO_PORT", 3001),
  design: port("DESIGN_PORT", 3003),
  proxy: port("PROXY_PORT", 3002),
};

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

const server = http.createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  const redirect = redirectResponse(url.pathname, url.search);
  if (redirect) {
    response.writeHead(redirect.status, { location: redirect.location });
    response.end();
    return;
  }
  gateway.web(request, response, { target: target(request) });
});
server.on("upgrade", (request, socket, head) => {
  gateway.ws(request, socket, head, { target: target(request) });
});
server.listen(ports.proxy, () => console.log(`Local gateway: http://localhost:${ports.proxy}`));
