import assert from "node:assert/strict";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), "../apps/home/public");
const types = new Map([
  [".png", "image/png"],
  [".webmanifest", "application/manifest+json"],
  [".js", "text/javascript; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".ico", "image/x-icon"],
]);

function servePublic() {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const path = normalize(join(publicDir, decodeURIComponent(url.pathname)));
    if (!path.startsWith(publicDir)) {
      response.writeHead(403);
      response.end();
      return;
    }
    const stream = createReadStream(path);
    stream.on("error", () => {
      response.writeHead(404);
      response.end();
    });
    stream.on("open", () => {
      response.writeHead(200, { "content-type": types.get(extname(path)) ?? "application/octet-stream" });
    });
    stream.pipe(response);
  });
  return new Promise((done) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      done({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

test("the manifest and every icon URL resolve as PNG", async () => {
  const { server, origin } = await servePublic();
  try {
    const manifestResponse = await fetch(new URL("/site.webmanifest", origin));
    assert.equal(manifestResponse.status, 200);
    assert.match(manifestResponse.headers.get("content-type") ?? "", /^application\/manifest\+json\b/);
    const manifest = await manifestResponse.json();
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.theme_color, "#fbfaf7");
    const icons = [
      ...manifest.icons,
      ...manifest.shortcuts.flatMap((shortcut) => shortcut.icons),
    ];
    for (const icon of icons) {
      const response = await fetch(new URL(icon.src, origin));
      assert.equal(response.status, 200, icon.src);
      assert.match(response.headers.get("content-type") ?? "", /^image\/png\b/, icon.src);
      const bytes = new Uint8Array(await response.arrayBuffer());
      assert.equal(bytes[0], 0x89, icon.src);
      assert.equal(String.fromCharCode(...bytes.slice(1, 4)), "PNG", icon.src);
    }
    const worker = await fetch(new URL("/sw.js", origin));
    assert.equal(worker.status, 200);
    assert.match(worker.headers.get("content-type") ?? "", /javascript/);
    const favicon = await readFile(resolve(publicDir, "favicon.svg"), "utf8");
    assert.match(favicon, /prefers-color-scheme:\s*dark/);
  } finally {
    await new Promise((done, reject) => server.close((error) => (error ? reject(error) : done())));
  }
});
