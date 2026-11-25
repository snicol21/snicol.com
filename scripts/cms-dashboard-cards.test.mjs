import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";

const root = new URL("..", import.meta.url).pathname;
const types = new Map([
  [".css", "text/css"],
  [".html", "text/html"],
  [".js", "text/javascript"],
  [".woff2", "font/woff2"],
]);

const fixture = `<!doctype html>
<html>
  <head>
    <link rel="stylesheet" href="/apps/content/node_modules/@payloadcms/ui/dist/styles.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/payload-admin.css" />
  </head>
  <body>
    <div class="snicol-cms-shell">
      <div class="card card-posts card--has-onclick" id="card-posts">
        <h3 class="card__title">Posts</h3>
        <div class="card__actions">
          <a class="btn btn--icon btn--icon-only btn--style-icon-label" href="/cms/collections/posts/create">+</a>
        </div>
        <a class="btn card__click btn--icon-style-without-border btn--size-medium btn--withoutPopup btn--style-none" href="/cms/collections/posts" aria-label="Show all Posts"></a>
      </div>
    </div>
  </body>
</html>`;

function serve() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/fixture") {
      response.writeHead(200, { "content-type": "text/html" });
      response.end(fixture);
      return;
    }
    const relative = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, "");
    if (relative.startsWith("..") || relative.includes(`..${sep}`)) {
      response.writeHead(403);
      response.end();
      return;
    }
    const path = join(root, relative);
    if (path !== root && !path.startsWith(root.endsWith(sep) ? root : root + sep)) {
      response.writeHead(403);
      response.end();
      return;
    }
    try {
      const body = await readFile(path);
      response.writeHead(200, { "content-type": types.get(extname(path)) ?? "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("fixture server has no port");
      resolve({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

test("a dashboard card link is the top element at the card center and title", async () => {
  const { server, origin } = await serve();
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const response = await page.goto(`${origin}/fixture`, { waitUntil: "load" });
    assert.equal(response?.status(), 200);
    const hit = await page.evaluate(() => {
      const card = document.querySelector("#card-posts");
      const title = card?.querySelector(".card__title");
      const link = card?.querySelector(".card__click");
      if (!(card instanceof HTMLElement) || !(title instanceof HTMLElement) || !(link instanceof HTMLAnchorElement)) {
        return null;
      }
      const cardBox = card.getBoundingClientRect();
      const titleBox = title.getBoundingClientRect();
      const pointOf = (box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
      const describe = (point) => {
        const top = document.elementFromPoint(point.x, point.y);
        return {
          tag: top?.tagName.toLowerCase() ?? null,
          className: top && typeof top.className === "string" ? top.className : "",
          href: top?.getAttribute("href") ?? null,
        };
      };
      const center = pointOf(cardBox);
      const titlePoint = pointOf(titleBox);
      return {
        center: describe(center),
        title: describe(titlePoint),
      };
    });
    assert.ok(hit, "card fixture did not render");
    assert.equal(hit.center.tag, "a", JSON.stringify(hit.center));
    assert.equal(hit.center.href, "/cms/collections/posts");
    assert.match(hit.center.className, /\bcard__click\b/);
    assert.equal(hit.title.tag, "a", JSON.stringify(hit.title));
    assert.equal(hit.title.href, "/cms/collections/posts");
  } finally {
    await browser?.close();
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});
