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

function sortHeader(id, label) {
  return `<th id="heading-${id}">
    <div class="sort-column">
      <span class="sort-column__label">${label}</span>
      <div class="sort-column__buttons">
        <button class="sort-column__button sort-column__asc" type="button" aria-label="Sort ${label} ascending"></button>
        <button class="sort-column__button sort-column__desc" type="button" aria-label="Sort ${label} descending"></button>
      </div>
    </div>
  </th>`;
}

function list(id, cells) {
  const headers = cells.map((cell) => (cell.select ? `<th id="heading-_select"></th>` : sortHeader(cell.name, cell.label))).join("");
  const body = cells
    .map((cell) =>
      cell.select
        ? `<td class="cell-_select"><input type="checkbox" aria-label="Select row" /></td>`
        : `<td class="cell-${cell.name}">${cell.value}</td>`,
    )
    .join("");
  return `<div class="collection-list" id="${id}">
    <div class="list-controls">
      <div class="search-bar">
        <div class="search-filter"><input class="search-filter__input" type="search" aria-label="Search" /></div>
        <div class="search-bar__actions">
          <button class="pill pill--style-light pill--size-small pill--has-action" type="button" id="${id}-columns">Columns</button>
          <button class="pill pill--style-light pill--size-small pill--has-action" type="button" id="${id}-filters">Filters</button>
        </div>
      </div>
    </div>
    <div class="table">
      <table>
        <thead><tr>${headers}</tr></thead>
        <tbody><tr>${body}</tr></tbody>
      </table>
    </div>
  </div>`;
}

const fixture = `<!doctype html>
<html>
  <head>
    <link rel="stylesheet" href="/apps/content/node_modules/@payloadcms/ui/dist/styles.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/payload-admin.css" />
  </head>
  <body>
    <div class="snicol-cms-shell">
      ${list("posts", [
        { select: true },
        { name: "title", label: "Title", value: "A very long published title about asymptotic notation and the cost of nested loops" },
        { name: "_status", label: "Status", value: "Draft" },
        { name: "publishedAt", label: "Published At", value: "March 28th 2023, 6:00 PM" },
      ])}
      ${list("media", [
        { select: true },
        { name: "filename", label: "Filename", value: "very-long-hills-at-dusk-export-final.png" },
        { name: "alt", label: "Alt", value: "Hills at dusk" },
        { name: "mimeType", label: "Mime Type", value: "image/png" },
      ])}
      <div class="table" id="editor-table">
        <table>
          <tbody><tr><td class="cell-name">Editor table</td><td class="cell-value">stays a table</td></tr></tbody>
        </table>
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

const widths = [1280, 1023, 640, 390, 375];

test("collection lists keep the controls above the header at every checked width", async () => {
  const { server, origin } = await serve();
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage();
    const response = await page.goto(`${origin}/fixture`, { waitUntil: "load" });
    assert.equal(response?.status(), 200);
    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, theme);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        const measured = await page.evaluate(() => {
          const describe = (listId) => {
            const list = document.getElementById(listId);
            const controls = list?.querySelector(".list-controls");
            const header = list?.querySelector("thead");
            const title = list?.querySelector("tbody td:not(.cell-_select)");
            const meta = [...(list?.querySelectorAll("tbody td:not(.cell-_select)") ?? [])].slice(1);
            const buttons = [...(list?.querySelectorAll(".sort-column__button") ?? [])];
            if (!(controls instanceof HTMLElement) || !(header instanceof HTMLElement) || !(title instanceof HTMLElement)) {
              return null;
            }
            const controlsBox = controls.getBoundingClientRect();
            const headerBox = header.getBoundingClientRect();
            const titleBox = title.getBoundingClientRect();
            const hits = buttons.map((button) => {
              const box = button.getBoundingClientRect();
              const label = button.closest(".sort-column")?.querySelector(".sort-column__label");
              const labelBox = label instanceof HTMLElement ? label.getBoundingClientRect() : null;
              const point = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
              const top = document.elementFromPoint(point.x, point.y);
              return {
                width: box.width,
                height: box.height,
                beside: labelBox ? box.top < labelBox.bottom && labelBox.top < box.bottom && box.left >= labelBox.left : false,
                hit: top === button || button.contains(top),
              };
            });
            const columns = list.querySelector(`#${listId}-columns`);
            const columnsBox = columns?.getBoundingClientRect();
            const columnsHit = columnsBox
              ? document.elementFromPoint(columnsBox.left + columnsBox.width / 2, columnsBox.top + columnsBox.height / 2)
              : null;
            return {
              gap: headerBox.top - controlsBox.bottom,
              titleTop: titleBox.top,
              metaTops: meta.map((cell) => cell.getBoundingClientRect().top),
              hits,
              columnsHit: columnsHit === columns || (columns instanceof HTMLElement && columns.contains(columnsHit)),
            };
          };
          const editor = document.querySelector("#editor-table table");
          const postsTable = document.querySelector("#posts .table table");
          return {
            posts: describe("posts"),
            media: describe("media"),
            editorDisplay: editor instanceof HTMLElement ? getComputedStyle(editor).display : null,
            postsDisplay: postsTable instanceof HTMLElement ? getComputedStyle(postsTable).display : null,
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          };
        });
        assert.ok(measured.posts, `${theme} ${width} posts fixture`);
        assert.ok(measured.media, `${theme} ${width} media fixture`);
        for (const name of ["posts", "media"]) {
          const list = measured[name];
          assert.ok(list.gap >= -0.5, `${theme} ${width} ${name} gap ${list.gap}`);
          assert.equal(list.columnsHit, true, `${theme} ${width} ${name} columns button`);
          assert.ok(list.hits.length >= 2, `${theme} ${width} ${name} sort buttons`);
          for (const hit of list.hits) {
            assert.ok(hit.width >= 44 && hit.height >= 44, `${theme} ${width} ${name} sort box ${hit.width}x${hit.height}`);
            assert.equal(hit.beside, true, `${theme} ${width} ${name} sort beside label`);
            assert.equal(hit.hit, true, `${theme} ${width} ${name} sort hit target`);
          }
        }
        if (width <= 640) {
          assert.equal(measured.postsDisplay, "block", `${theme} ${width} list table`);
          assert.equal(measured.editorDisplay, "table", `${theme} ${width} editor table`);
          for (const name of ["posts", "media"]) {
            const list = measured[name];
            assert.ok(list.metaTops.length >= 1, `${theme} ${width} ${name} meta`);
            for (const top of list.metaTops) {
              assert.ok(top >= list.titleTop + 8, `${theme} ${width} ${name} meta ${top} vs title ${list.titleTop}`);
            }
            const first = list.metaTops[0];
            for (const top of list.metaTops) {
              assert.ok(Math.abs(top - first) <= 1, `${theme} ${width} ${name} meta line ${list.metaTops.join(",")}`);
            }
          }
          assert.ok(
            measured.scrollWidth <= measured.clientWidth + 1,
            `${theme} ${width} scroll ${measured.scrollWidth} vs ${measured.clientWidth}`,
          );
        } else {
          assert.equal(measured.postsDisplay, "table", `${theme} ${width} list table`);
        }
      }
    }
  } finally {
    await browser?.close();
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});
