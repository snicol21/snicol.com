import assert from "node:assert/strict";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

const require = createRequire(fileURLToPath(new URL("../packages/ui/package.json", import.meta.url)));
const { transpileModule, ModuleKind, ScriptTarget } = require("typescript");

function browserScript(source) {
  return transpileModule(source, {
    compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
  }).outputText;
}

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

function row(cells) {
  const body = cells
    .map((cell) =>
      cell.select
        ? `<td class="cell-_select"><input type="checkbox" aria-label="Select row" /></td>`
        : `<td class="cell-${cell.name}">${cell.value}</td>`,
    )
    .join("");
  return `<tr>${body}</tr>`;
}

function list(id, cells, more = []) {
  const headers = cells
    .map((cell) =>
      cell.select
        ? `<th id="heading-_select"><input type="checkbox" aria-label="Select all" /></th>`
        : sortHeader(cell.name, cell.label),
    )
    .join("");
  const rows = [cells, ...more].map((entry) => row(entry)).join("");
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
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;
}

const fixture = `<!doctype html>
<html>
  <head>
    <style>html { scrollbar-width: none; } body { margin: 0; }</style>
    <link rel="stylesheet" href="/apps/content/node_modules/@payloadcms/ui/dist/styles.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/payload-admin.css" />
  </head>
  <body>
    <div class="snicol-cms-shell" style="box-sizing: border-box; padding-inline: 16px;">
      ${list(
        "posts",
        [
          { select: true },
          { name: "title", label: "Title", value: '<a href="/post">A very long published title about asymptotic notation and the cost of nested loops across a narrow phone column</a>' },
          { name: "_status", label: "Status", value: "Draft" },
          { name: "publishedAt", label: "Published At", value: "March 28th 2023, 6:00 PM" },
          { name: "viewPost", label: "View post", value: '<a class="snicol-cms-view-post" href="/blog/post">View post</a>' },
        ],
        [[
          { select: true },
          { name: "title", value: '<a href="/short">Short title</a>' },
          { name: "_status", value: "Published" },
          { name: "publishedAt", value: "June 2nd 2024, 3:30 PM" },
          { name: "viewPost", value: '<a class="snicol-cms-view-post" href="/blog/short">View post</a>' },
        ]],
      )}
      <div style="height: 1600px"></div>
      <div class="collection-list__list-selection">
        <div class="list-selection">
          <span>1 selected</span>
          <div class="list-selection__actions">
            <button class="btn btn--style-none list-selection__button" type="button">Select all</button>
          </div>
          <div class="list-selection__actions">
            <button class="btn btn--style-none list-selection__button" type="button">Edit</button>
            <button class="btn btn--style-none list-selection__button" type="button">Publish</button>
            <button class="btn btn--style-none list-selection__button" type="button">Unpublish</button>
            <button class="btn btn--style-none list-selection__button" type="button">Delete</button>
          </div>
        </div>
      </div>
      ${list("media", [
        { select: true },
        { name: "filename", label: "File Name", value: '<a href="/file">very-long-hills-at-dusk-export-final.png</a>' },
        { name: "alt", label: "Alt", value: "Hills at dusk" },
        { name: "updatedAt", label: "Updated At", value: "November 25th 2026, 3:01 AM" },
        { name: "createdAt", label: "Created At", value: "November 25th 2026, 3:01 AM" },
      ])}
      ${list("users", [
        { select: true },
        { name: "name", label: "Name", value: '<a href="/user">Spencer Nicol</a>' },
        { name: "email", label: "Email", value: "spencer@snicol.com" },
        { name: "sub", label: "Sub", value: "spencer" },
        { name: "roles", label: "Roles", value: "Admin" },
      ])}
      <div class="snicol-cms-portal">
        <div class="payload__modal-container">
          <div class="confirmation-modal__wrapper" id="delete-wrap">
            <div class="confirmation-modal__content" id="delete-copy">
              <h2>Confirm deletion</h2>
              <p>You are about to delete 1 Post</p>
            </div>
          </div>
        </div>
      </div>
      <div class="table" id="editor-table">
        <table>
          <tbody><tr><td class="cell-name">Editor table</td><td class="cell-value">stays a table</td></tr></tbody>
        </table>
      </div>
    </div>
    <script type="module">
      import { enhanceListCards } from "/apps/content/src/admin/list-cards.ts";
      const lists = [
        ["posts", "title"],
        ["media", "filename"],
        ["users", "name"],
      ];
      for (const [id, titleField] of lists) {
        const root = document.getElementById(id);
        if (root) enhanceListCards(root, { titleField, canDelete: true });
      }
      document.documentElement.dataset.cardsReady = "1";
    </script>
  </body>
</html>`;

const stackFixture = `<!doctype html>
<html>
  <head>
    <style>html { scrollbar-width: none; } body { margin: 0; }</style>
    <link rel="stylesheet" href="/apps/content/node_modules/@payloadcms/ui/dist/styles.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/payload-admin.css" />
  </head>
  <body>
    <div class="snicol-cms-shell">
      <div class="site-shell-main">
        <div class="collection-list">
          <label class="cell-_select"><input id="row-check" type="checkbox" aria-label="Select row" /> Select</label>
          <div style="height: 1600px"></div>
          <div class="page-controls" id="pager">1-10 of 10</div>
          <div class="collection-list__list-selection" id="bar"></div>
        </div>
      </div>
      <footer class="site-footer" id="footer" style="min-height: 200px">
        <a id="footer-link" href="#footer" style="display: block; min-height: 200px">Home Portfolio Blog</a>
      </footer>
    </div>
    <template id="selection-template">
      <div class="list-selection">
        <span>1 selected</span>
        <div class="list-selection__actions">
          <button id="select-all" class="btn btn--style-none list-selection__button" type="button">Select all</button>
        </div>
      </div>
    </template>
    <script>
      document.getElementById("row-check").addEventListener("change", () => {
        const bar = document.getElementById("bar");
        if (!bar.querySelector(".list-selection")) {
          bar.append(document.getElementById("selection-template").content.cloneNode(true));
        }
        document.getElementById("select-all").addEventListener("click", () => {
          document.getElementById("select-all").dataset.tapped = "1";
        });
      });
    </script>
  </body>
</html>`;

const overlapRows = Array.from({ length: 12 }, (_, index) => index + 1)
  .map(
    (index) =>
      `<tr style="min-height:56px"><td class="cell-_select"><input type="checkbox" aria-label="Select post ${index}" checked /></td><td class="cell-title"><a href="/post-${index}">Post ${index} about the selection bar</a></td></tr>`,
  )
  .join("");

const overlapFixture = `<!doctype html>
<html>
  <head>
    <style>html { scrollbar-width: none; } body { margin: 0; }</style>
    <link rel="stylesheet" href="/apps/content/node_modules/@payloadcms/ui/dist/styles.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/payload-admin.css" />
  </head>
  <body>
    <div class="snicol-cms-shell">
      <div class="site-shell-main">
        <div class="collection-list collection-list--posts" id="posts">
          <div class="gutter collection-list__wrap">
            <div class="collection-list__tables">
              <div class="table">
                <table><tbody>${overlapRows}</tbody></table>
              </div>
            </div>
            <div class="snicol-cms-list-end">
            <div class="page-controls">
              <div class="paginator" id="pager">‹ 1 2 ›</div>
              <div class="page-controls__page-info" id="page-info">1-12 of 12</div>
              <div class="per-page" id="per-page">Per Page: 10</div>
            </div>
            <div class="collection-list__list-selection" id="bar">
              <div class="list-selection">
                <span id="count">1 selected</span>
                <div class="list-selection__actions">
                  <button id="select-all" class="btn btn--style-none list-selection__button" type="button">Select all</button>
                </div>
                <div class="list-selection__actions">
                  <button id="edit" class="btn btn--style-none list-selection__button" type="button">Edit</button>
                  <button id="publish" class="btn btn--style-none list-selection__button" type="button">Publish</button>
                  <button id="unpublish" class="btn btn--style-none list-selection__button" type="button">Unpublish</button>
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>
      <footer class="site-footer" id="footer">
        <p id="copyright" style="margin:0;width:76px;height:18px;font:16px/18px sans-serif">(c) 2026 Spencer Nicol</p>
      </footer>
    </div>
    <div class="snicol-cms-portal">
      <div class="payload__modal-container">
        <div class="drawer__content">
          <div class="drawer__content-children" id="drawer-pad" style="box-sizing:border-box;padding-inline:24px">
            <div class="collection-list">
              <div class="collection-list__list-selection" id="empty-bar"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </body>
</html>`;

const scrollFixture = `<!doctype html>
<html>
  <head>
    <style>html { scrollbar-width: none; } body { margin: 0; }</style>
    <link rel="stylesheet" href="/apps/content/node_modules/@payloadcms/ui/dist/styles.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/payload-admin.css" />
  </head>
  <body>
    <div class="snicol-cms-shell" style="box-sizing: border-box; padding-inline: 16px;">
      <div class="collection-list" id="wide">
        <div class="table">
          <table>
            <thead>
              <tr>
                <th id="heading-_select">Select</th>
                <th id="heading-name"><span class="sort-column__label">Name</span></th>
                <th id="heading-notes"><span class="sort-column__label">Notes</span></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="cell-_select"><input type="checkbox" aria-label="Select row" /></td>
                <td class="cell-name"><a href="/wide">Wide row</a></td>
                <td class="cell-notes"><table><tbody><tr><td>nested schedule</td></tr></tbody></table>MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <script type="module">
      import { enhanceListCards } from "/apps/content/src/admin/list-cards.ts";
      const root = document.getElementById("wide");
      document.documentElement.dataset.listMode = enhanceListCards(root, { titleField: "name", canDelete: false });
    </script>
  </body>
</html>`;

function docControls(id, buttons) {
  const controls = buttons
    .map(
      (button) =>
        `<div class="form-submit"><button class="btn btn--style-${button.style} btn--size-medium btn--withoutPopup" id="${id}-${button.id}" type="button">${button.label}</button></div>`,
    )
    .join("");
  return `<div class="doc-controls gutter gutter--left gutter--right" id="${id}">
    <div class="doc-controls__wrapper">
      <div class="doc-controls__content">
        <ul class="doc-controls__meta">
          <li class="doc-controls__status doc-controls__list-item"><p class="doc-controls__label">Status:</p><p class="doc-controls__value">Published</p></li>
          <li class="doc-controls__list-item doc-controls__value-wrap"><p class="doc-controls__label">Last Modified:&nbsp;</p><p class="doc-controls__value">December 1st 2026, 12:04 PM</p></li>
          <li class="doc-controls__list-item doc-controls__value-wrap" id="${id}-created"><p class="doc-controls__label">Created:&nbsp;</p><p class="doc-controls__value">December 1st 2026, 12:04 PM</p></li>
        </ul>
      </div>
      <div class="doc-controls__controls-wrapper" id="${id}-wrap">
        <div class="doc-controls__controls">${controls}</div>
        <div class="popup doc-controls__popup">
          <div class="popup__trigger-wrap">
            <button class="popup-button popup-button--default popup-button--background" id="${id}-more" type="button" aria-label="More options">
              <div class="doc-controls__dots"><div></div><div></div><div></div></div>
            </button>
          </div>
        </div>
      </div>
    </div>
    <div class="doc-controls__divider" id="${id}-divider"></div>
  </div>`;
}

const controlsFixture = `<!doctype html>
<html dir="ltr">
  <head>
    <style>html { scrollbar-width: none; } body { margin: 0; }</style>
    <link rel="stylesheet" href="/apps/content/node_modules/@payloadcms/next/dist/prod/styles.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/payload-admin.css" />
  </head>
  <body>
    <div class="snicol-cms-shell">
      <div class="site-frame">
        <div class="snicol-cms-document">
          ${docControls("posts", [
            { id: "draft", style: "secondary", label: "Save Draft" },
            { id: "publish", style: "primary", label: "Publish changes" },
          ])}
          ${docControls("save", [{ id: "save", style: "primary", label: "Save" }])}
        </div>
      </div>
    </div>
  </body>
</html>`;

const loginFixture = `<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <style>html { font-size: 16px; scrollbar-width: none; } body { margin: 0; } #card { box-sizing: border-box; padding-block: 1.5rem; } .login-form { display: flex; flex-direction: column; } .login-form :is(p, label, input, button) { margin: 0; } .login-form :is(input, button) { box-sizing: border-box; }</style>
    <link rel="stylesheet" href="/packages/ui/src/styles/tokens.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/site-shell.css" />
  </head>
  <body>
    <div class="site-shell">
      <div class="site-shell-main">
        <div class="site-frame">
          <div id="lead"></div>
          <main class="login-panel">
            <div id="card">
              <form class="login-form">
                <p>Enter your email and your password.</p>
                <label for="password">Password</label>
                <input id="password" name="password" type="password" />
                <button type="submit">Sign in</button>
              </form>
            </div>
          </main>
        </div>
      </div>
      <footer class="site-footer" id="footer">
        <div class="site-frame"><p class="site-footer-copy">Spencer Nicol</p></div>
      </footer>
    </div>
  </body>
</html>`;

const dashboardFixture = `<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>html { font-size: 16px; scrollbar-width: none; } body { margin: 0; }</style>
    <link rel="stylesheet" href="/apps/content/node_modules/@payloadcms/ui/dist/styles.css" />
    <link rel="stylesheet" href="/packages/ui/src/styles/payload-admin.css" />
  </head>
  <body>
    <div class="snicol-cms-shell">
      <div class="site-shell-main">
        <header class="snicol-page-header" data-snicol-page-header="">
          <div class="snicol-page-header__subtitle">
            <p class="snicol-cms-intro" id="intro">Write posts, notes, and journal entries here.</p>
          </div>
        </header>
        <div class="collections" id="collections">
          <div class="collections__wrap">
            <h2 class="collections__label">Collections</h2>
          </div>
        </div>
      </div>
    </div>
  </body>
</html>`;

function serve() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/fixture" || url.pathname === "/stack" || url.pathname === "/overlap" || url.pathname === "/scroll" || url.pathname === "/login" || url.pathname === "/controls" || url.pathname === "/dashboard") {
      const pages = new Map([
        ["/fixture", fixture],
        ["/stack", stackFixture],
        ["/overlap", overlapFixture],
        ["/scroll", scrollFixture],
        ["/login", loginFixture],
        ["/controls", controlsFixture],
        ["/dashboard", dashboardFixture],
      ]);
      response.writeHead(200, { "content-type": "text/html" });
      response.end(pages.get(url.pathname));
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
      if (extname(path) === ".ts") {
        const source = await readFile(path, "utf8");
        response.writeHead(200, { "content-type": "text/javascript" });
        response.end(browserScript(source));
        return;
      }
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
  const engines = [
    { name: "chromium", launch: () => chromium.launch(), widths },
    { name: "webkit", launch: () => webkit.launch(), widths: [375] },
  ];
  try {
    for (const engine of engines) {
    const browser = await engine.launch();
    try {
    const page = await browser.newPage();
            const response = await page.goto(`${origin}/fixture`, { waitUntil: "load" });
    assert.equal(response?.status(), 200);
    await page.waitForFunction(() => document.documentElement.dataset.cardsReady === "1");
    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, theme);
      for (const width of engine.widths) {
        await page.setViewportSize({ width, height: 900 });
        if (width <= 640) {
          const rowCheck = page.locator("#posts tbody tr").first().locator("input[type=checkbox]");
          if (!(await rowCheck.isChecked())) await rowCheck.click();
        }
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
            controls.scrollIntoView({ block: "start" });
            const controlsBox = controls.getBoundingClientRect();
            const headerBox = header.getBoundingClientRect();
            const titleBox = title.getBoundingClientRect();
            const titleLink = title.querySelector("a");
            const linkStyle = titleLink instanceof HTMLElement ? getComputedStyle(titleLink) : null;
            const metaStyle = meta[0] instanceof HTMLElement ? getComputedStyle(meta[0]) : null;
            const lineCount = (node) => {
              if (!(node instanceof HTMLElement)) return 0;
              const range = document.createRange();
              range.selectNodeContents(node);
              const tops = new Set([...range.getClientRects()].filter((rect) => rect.height > 0).map((rect) => Math.round(rect.top)));
              return tops.size;
            };
            const headerBoxes = [...list.querySelectorAll("thead th")]
              .map((cell) => {
                const box = cell.getBoundingClientRect();
                return {
                  text: cell.textContent.replace(/\s+/g, " ").trim().slice(0, 20),
                  top: box.top,
                  bottom: box.bottom,
                  width: Math.round(box.width),
                };
              })
              .sort((a, b) => a.top - b.top);
            let headerRows = 0;
            let rowBottom = -Infinity;
            for (const cell of headerBoxes) {
              if (cell.top >= rowBottom - 1) headerRows += 1;
              rowBottom = Math.max(rowBottom, cell.bottom);
            }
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
              metaWidths: meta.map((cell) => Math.round(cell.getBoundingClientRect().width)),
              headerRows,
              listWidth: list.clientWidth,
              headerBoxes,
              titleWeight: linkStyle?.fontWeight ?? null,
              titleColor: linkStyle?.color ?? null,
              metaColor: metaStyle?.color ?? null,
              metaSize: metaStyle?.fontSize ?? null,
              metaWrap: metaStyle?.overflowWrap ?? null,
              lines: Object.fromEntries(
                [...list.querySelectorAll("tbody td")].map((cell) => [cell.className, lineCount(cell)]),
              ),
              hits,
              columnsHit: columnsHit === columns || (columns instanceof HTMLElement && columns.contains(columnsHit)),
            };
          };
          window.scrollTo(0, 0);
          const selection = document.querySelector(".collection-list__list-selection");
          const selectionBox = selection instanceof HTMLElement ? selection.getBoundingClientRect() : null;
          const postsColumn = document.getElementById("posts")?.getBoundingClientRect();
            const lineCenter = (node) => {
              const range = document.createRange();
              range.selectNodeContents(node);
              const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
              if (rects.length === 0) return null;
              const first = rects.reduce((best, rect) => (rect.top < best.top ? rect : best));
              return first.top + first.height / 2;
            };
          const controlCenter = (node) => {
            const box = node.getBoundingClientRect();
            return box.top + box.height / 2;
          };
          const postsRows = [...document.querySelectorAll("#posts tbody tr")];
          const align = postsRows.map((entry) => {
            const control = entry.querySelector(".cell-_select input");
            const link = entry.querySelector("td[data-card-title] a, td a");
            const linkLine = link instanceof HTMLElement ? lineCenter(link) : null;
            return control instanceof HTMLElement && linkLine !== null
              ? Math.round((controlCenter(control) - linkLine) * 10) / 10
              : null;
          });
          const headerControl = document.querySelector("#posts #heading-_select input");
          const headerLabel = document.querySelector("#posts #heading-title .sort-column__label");
          const headerLine = headerLabel instanceof HTMLElement ? lineCenter(headerLabel) : null;
          const headerOffset = headerControl instanceof HTMLElement && headerLine !== null
            ? Math.round((controlCenter(headerControl) - headerLine) * 10) / 10
            : null;
          const wrappedLines = (() => {
            const link = postsRows[0]?.querySelector("a");
            if (!(link instanceof HTMLElement)) return 0;
            const range = document.createRange();
            range.selectNodeContents(link);
            return new Set([...range.getClientRects()].filter((rect) => rect.height > 0).map((rect) => Math.round(rect.top))).size;
          })();
          const selectionButtons = [...(selection?.querySelectorAll(".list-selection__button") ?? [])].map((button) => {
            const box = button.getBoundingClientRect();
            return { height: box.height, left: box.left, right: box.right, top: box.top };
          });
          const action = selection?.querySelector(".list-selection__actions");
          const editor = document.querySelector("#editor-table table");
          const postsTable = document.querySelector("#posts .table table");
          return {
            posts: describe("posts"),
            media: describe("media"),
            users: describe("users"),
            editorDisplay: editor instanceof HTMLElement ? getComputedStyle(editor).display : null,
            postsDisplay: postsTable instanceof HTMLElement ? getComputedStyle(postsTable).display : null,
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
            listLeft: postsColumn?.left ?? null,
            listRight: postsColumn?.right ?? null,
            selection: {
              left: selectionBox?.left ?? null,
              right: selectionBox?.right ?? null,
              top: selectionBox?.top ?? null,
              bottom: selectionBox?.bottom ?? null,
              width: selectionBox?.width ?? null,
              height: selectionBox?.height ?? null,
              rowGap: action instanceof HTMLElement ? getComputedStyle(action).rowGap : null,
              buttons: selectionButtons,
            },
            align,
            headerOffset,
            wrappedLines,
            viewportHeight: window.innerHeight,
          };
        });
        const label = `${engine.name} ${theme} ${width}`;
        if (engine.name === "webkit" && width === 375) {
          const snapshot = await page.locator("#posts table").ariaSnapshot();
          for (const role of ["table", "row", "cell", "columnheader"]) {
            assert.match(snapshot, new RegExp(`\\b${role}\\b`), `${label} role ${role}\n${snapshot}`);
          }
        }
        assert.ok(measured.posts, `${label} posts fixture`);
        assert.ok(measured.media, `${theme} ${width} media fixture`);
        assert.ok(measured.users, `${theme} ${width} users fixture`);
        for (const name of ["posts", "media", "users"]) {
          const list = measured[name];
          assert.equal(list.columnsHit, true, `${theme} ${width} ${name} columns button`);
          if (width > 640) {
            assert.ok(list.gap >= -0.5, `${theme} ${width} ${name} gap ${list.gap}`);
            assert.ok(list.hits.length >= 2, `${theme} ${width} ${name} sort buttons`);
            for (const hit of list.hits) {
              assert.ok(hit.width >= 44 && hit.height >= 44, `${theme} ${width} ${name} sort box ${hit.width}x${hit.height}`);
              assert.equal(hit.beside, true, `${theme} ${width} ${name} sort beside label`);
              assert.equal(hit.hit, true, `${theme} ${width} ${name} sort hit target`);
            }
          }
        }
        if (theme === "light" && width === 1280) {
          const dialog = await page.evaluate(() => {
            const content = document.getElementById("delete-copy");
            const wrapper = document.getElementById("delete-wrap");
            const border = (node) => (node instanceof HTMLElement ? getComputedStyle(node).borderTopWidth : "missing");
            return { content: border(content), wrapper: border(wrapper) };
          });
          assert.equal(dialog.content, "0px", `delete copy border ${dialog.content}`);
          assert.equal(dialog.wrapper, "1px", `delete wrapper border ${dialog.wrapper}`);
        }
        if (width <= 640) {
          assert.equal(measured.postsDisplay, "block", `${theme} ${width} list table`);
          assert.equal(measured.editorDisplay, "table", `${theme} ${width} editor table`);
          for (const name of ["posts", "media", "users"]) {
            const list = measured[name];
            assert.ok(list.metaTops.length >= 1, `${theme} ${width} ${name} meta`);
            for (const top of list.metaTops) {
              assert.ok(top >= list.titleTop + 8, `${theme} ${width} ${name} meta ${top} vs title ${list.titleTop}`);
            }
            assert.equal(list.titleWeight, "500", `${theme} ${width} ${name} title weight`);
            assert.equal(list.metaSize, "14px", `${theme} ${width} ${name} meta size`);
            assert.equal(list.metaWrap, "normal", `${theme} ${width} ${name} meta wrap`);
            const widths = list.metaWidths;
            if (widths.length > 1) {
              assert.ok(Math.max(...widths) - Math.min(...widths) > 8, `${theme} ${width} ${name} meta widths ${widths.join(",")}`);
            }
          }
          assert.equal(measured.posts.lines["cell-publishedAt"], 1, `${theme} ${width} date lines`);
          assert.equal(measured.users.lines["cell-email"], 1, `${theme} ${width} email lines`);
          const bar = measured.selection;
          assert.ok(bar.buttons.length >= 4, `${theme} ${width} selection buttons`);
          assert.equal(bar.rowGap, "4px", `${theme} ${width} selection row gap`);
          for (const button of bar.buttons) {
            assert.ok(button.height >= 44, `${theme} ${width} selection height ${button.height}`);
            assert.ok(button.left >= bar.left - 1 && button.right <= bar.right + 1, `${theme} ${width} selection bounds`);
          }
          assert.ok(Math.abs(bar.left - measured.listLeft) <= 1, `${theme} ${width} selection left ${bar.left} vs list ${measured.listLeft}`);
          assert.ok(Math.abs(bar.right - measured.listRight) <= 1, `${theme} ${width} selection right ${bar.right} vs list ${measured.listRight}`);
          assert.ok(bar.top >= -1 && bar.bottom <= measured.viewportHeight + 1, `${theme} ${width} selection off screen ${bar.top}-${bar.bottom}`);
          assert.ok(Math.abs(measured.align[0]) <= 2, `${theme} ${width} wrapped title offset ${measured.align[0]} lines ${measured.wrappedLines}`);
          assert.ok(measured.wrappedLines > 1, `${theme} ${width} title did not wrap`);
          assert.ok(Math.abs(measured.align[1]) <= 2, `${theme} ${width} short title offset ${measured.align[1]}`);
          assert.ok(
            measured.scrollWidth <= measured.clientWidth + 1,
            `${theme} ${width} scroll ${measured.scrollWidth} vs ${measured.clientWidth}`,
          );
          const rowOutline = await page.evaluate(() => {
            const row = document.querySelector("#posts tbody tr");
            return row instanceof HTMLElement ? getComputedStyle(row).outlineStyle : "missing";
          });
          assert.equal(rowOutline, "none", `${theme} ${width} selected row outline ${rowOutline}`);
        } else {
          assert.equal(measured.postsDisplay, "table", `${theme} ${width} list table`);
        }
      }
    }
    } finally {
      await browser.close();
    }
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test("a selected row keeps the selection bar above the footer", async () => {
  const { server, origin } = await serve();
  const engines = [
    { name: "chromium", launch: () => chromium.launch() },
    { name: "webkit", launch: () => webkit.launch() },
  ];
  try {
    for (const engine of engines) {
      const browser = await engine.launch();
      try {
        const page = await browser.newPage();
        for (const width of [640, 390, 375]) {
          await page.setViewportSize({ width, height: 760 });
          await page.goto(`${origin}/stack`, { waitUntil: "load" });
          await page.locator("#row-check").click();
          await page.locator("#select-all").waitFor();
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          const hit = await page.evaluate(() => {
            const button = document.getElementById("select-all");
            const bar = document.getElementById("bar");
            const box = button.getBoundingClientRect();
            const barBox = bar.getBoundingClientRect();
            const point = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
            const top = document.elementFromPoint(point.x, point.y);
            return {
              position: getComputedStyle(bar).position,
              inView: barBox.top >= -1 && barBox.bottom <= window.innerHeight + 1,
              hit: top === button || button.contains(top),
              tag: top?.id || top?.tagName || null,
            };
          });
          assert.equal(hit.position, "sticky", `${engine.name} ${width} bar position`);
          assert.equal(hit.inView, true, `${engine.name} ${width} bar in view`);
          assert.equal(hit.hit, true, `${engine.name} ${width} pointer hit ${hit.tag}`);
          const point = await page.locator("#select-all").boundingBox();
          await page.mouse.click(point.x + point.width / 2, point.y + point.height / 2);
          assert.equal(await page.locator("#select-all").getAttribute("data-tapped"), "1", `${engine.name} ${width} tap`);
        }
      } finally {
        await browser.close();
      }
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test("an empty selection bar is not pinned and the footer gap stays 24px", async () => {
  const { server, origin } = await serve();
  const engines = [
    { name: "chromium", launch: () => chromium.launch() },
    { name: "webkit", launch: () => webkit.launch() },
  ];
  try {
    for (const engine of engines) {
      const browser = await engine.launch();
      try {
        const page = await browser.newPage();
        for (const width of [640, 390, 375]) {
          await page.setViewportSize({ width, height: 760 });
          await page.goto(`${origin}/stack`, { waitUntil: "load" });
          const idle = await page.evaluate(() => {
            const bar = document.getElementById("bar");
            const pager = document.getElementById("pager");
            const footer = document.getElementById("footer");
            const fixed = [...document.querySelectorAll("*")].some((node) => {
              const style = getComputedStyle(node);
              return style.position === "fixed" && style.bottom === "0px";
            });
            return {
              position: getComputedStyle(bar).position,
              fixed,
              gap: footer.getBoundingClientRect().top - pager.getBoundingClientRect().bottom,
            };
          });
          assert.equal(idle.position, "static", `${engine.name} ${width} empty bar ${idle.position}`);
          assert.equal(idle.fixed, false, `${engine.name} ${width} fixed while idle`);
          assert.ok(Math.abs(idle.gap - 24) <= 1, `${engine.name} ${width} gap ${idle.gap}`);

          await page.locator("#row-check").click();
          await page.locator("#select-all").waitFor();
          const pinned = await page.evaluate(() => {
            const bar = document.getElementById("bar").getBoundingClientRect();
            return {
              position: getComputedStyle(document.getElementById("bar")).position,
              inView: bar.top >= -1 && bar.bottom <= window.innerHeight + 1,
            };
          });
          assert.equal(pinned.position, "sticky", `${engine.name} ${width} selected bar`);
          assert.equal(pinned.inView, true, `${engine.name} ${width} selected bar in view`);
          const chrome = await page.evaluate(() => {
            const list = document.querySelector(".collection-list");
            const bar = document.getElementById("bar");
            const swatch = document.createElement("div");
            swatch.style.background = "var(--background)";
            document.body.append(swatch);
            const token = getComputedStyle(swatch).backgroundColor;
            swatch.remove();
            return {
              pad: list instanceof HTMLElement ? getComputedStyle(list).paddingBottom : "missing",
              background: bar instanceof HTMLElement ? getComputedStyle(bar).backgroundColor : "missing",
              token,
            };
          });
          assert.equal(chrome.pad, "0px", `${engine.name} ${width} selection gap ${chrome.pad}`);
          assert.equal(chrome.background, chrome.token, `${engine.name} ${width} bar background ${chrome.background}`);
          assert.notEqual(chrome.background, "rgba(0, 0, 0, 0)", `${engine.name} ${width} bar is transparent`);
        }
      } finally {
        await browser.close();
      }
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test("a pinned selection bar stays off the footer and the pager, and a drawer leaves the empty bar unpainted", async () => {
  const { server, origin } = await serve();
  const viewports = [
    { width: 375, height: 700 },
    { width: 375, height: 667 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 500, height: 900 },
  ];
  try {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      for (const theme of ["light", "dark"]) {
        for (const viewport of viewports) {
          await page.setViewportSize(viewport);
          await page.goto(`${origin}/overlap`, { waitUntil: "load" });
          await page.evaluate((value) => {
            document.documentElement.dataset.theme = value;
          }, theme);
          const label = `${theme} ${viewport.width}x${viewport.height}`;
          const read = () =>
            page.evaluate(() => {
              const box = (id) => {
                const node = document.getElementById(id);
                if (!(node instanceof HTMLElement)) return null;
                const rect = node.getBoundingClientRect();
                return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
              };
              const bar = document.getElementById("bar");
              const list = document.getElementById("posts");
              const barBox = box("bar");
              const listBox = list instanceof HTMLElement ? list.getBoundingClientRect() : null;
              const point = barBox
                ? { x: (barBox.left + barBox.right) / 2, y: (barBox.top + barBox.bottom) / 2 }
                : null;
              const top = point ? document.elementFromPoint(point.x, point.y) : null;
              const swatch = document.createElement("div");
              swatch.style.background = "var(--background)";
              document.body.append(swatch);
              const token = getComputedStyle(swatch).backgroundColor;
              swatch.remove();
              const empty = document.getElementById("empty-bar");
              const pad = document.getElementById("drawer-pad");
              const emptyBox = box("empty-bar");
              const padBox = pad instanceof HTMLElement ? pad.getBoundingClientRect() : null;
              const padLeft = pad instanceof HTMLElement ? Number.parseFloat(getComputedStyle(pad).paddingLeft) : 0;
              const padRight = pad instanceof HTMLElement ? Number.parseFloat(getComputedStyle(pad).paddingRight) : 0;
              const count = box("count");
              const selectAll = box("select-all");
              const edit = box("edit");
              const publish = box("publish");
              const unpublish = box("unpublish");
              const pager = box("pager");
              const pageInfo = box("page-info");
              const perPage = box("per-page");
              const pageControls = document.querySelector(".page-controls");
              const pageControlsBox = pageControls instanceof HTMLElement ? pageControls.getBoundingClientRect() : null;
              const copyright = box("copyright");
              const hits = (a, b) =>
                Boolean(a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5);
              return {
                position: bar instanceof HTMLElement ? getComputedStyle(bar).position : "missing",
                background: bar instanceof HTMLElement ? getComputedStyle(bar).backgroundColor : "missing",
                token,
                pad: list instanceof HTMLElement ? getComputedStyle(list).paddingBottom : "missing",
                insetLeft: barBox && listBox ? barBox.left - listBox.left : null,
                insetRight: barBox && listBox ? listBox.right - barBox.right : null,
                textInset: count && listBox ? count.left - listBox.left : null,
                barLeft: barBox?.left ?? null,
                barRight: barBox?.right ?? null,
                listLeft: listBox?.left ?? null,
                listRight: listBox?.right ?? null,
                through: top instanceof Element && bar instanceof HTMLElement ? bar.contains(top) : false,
                countHits: hits(count, copyright) || hits(count, pager),
                selectHits: hits(selectAll, copyright) || hits(selectAll, pager),
                editHits: hits(edit, copyright) || hits(edit, pager),
                publishHits: hits(publish, copyright) || hits(publish, pager),
                unpublishHits: hits(unpublish, copyright) || hits(unpublish, pager),
                pagerHeight: pager?.height ?? 0,
                pagerTop: pager?.top ?? null,
                pageInfoTop: pageInfo?.top ?? null,
                perPageTop: perPage?.top ?? null,
                pagerBottom: pageControlsBox?.bottom ?? pager?.bottom ?? null,
                barTop: barBox?.top ?? null,
                pageControlsDisplay: pageControls instanceof HTMLElement ? getComputedStyle(pageControls).display : "missing",
                scrollWidth: document.documentElement.scrollWidth,
                clientWidth: document.documentElement.clientWidth,
                empty: {
                  position: empty instanceof HTMLElement ? getComputedStyle(empty).position : "missing",
                  background: empty instanceof HTMLElement ? getComputedStyle(empty).backgroundColor : "missing",
                  height: emptyBox?.height ?? null,
                  right: emptyBox?.right ?? null,
                  contentRight: padBox ? padBox.right - padRight : null,
                  contentLeft: padBox ? padBox.left + padLeft : null,
                  left: emptyBox?.left ?? null,
                },
              };
            });
          const places = ["top", "half", "end"];
          for (const place of places) {
            await page.evaluate((name) => {
              const max = document.documentElement.scrollHeight - window.innerHeight;
              const next = name === "top" ? 0 : name === "end" ? max : max / 2;
              window.scrollTo(0, next);
            }, place);
            const measured = await read();
            assert.equal(measured.position, "sticky", `${label} ${place} position ${measured.position}`);
            assert.equal(measured.background, measured.token, `${label} ${place} background ${measured.background}`);
            assert.equal(measured.pad, "0px", `${label} ${place} list padding ${measured.pad}`);
            assert.ok(measured.insetLeft !== null && Math.abs(measured.insetLeft) <= 1, `${label} ${place} painted left ${measured.barLeft} vs list ${measured.listLeft}`);
            assert.ok(measured.insetRight !== null && Math.abs(measured.insetRight) <= 1, `${label} ${place} painted right ${measured.barRight} vs list ${measured.listRight}`);
            assert.ok(measured.textInset !== null && Math.abs(measured.textInset - 32) <= 1, `${label} ${place} text inset ${measured.textInset}`);
            if (place === "half" && (viewport.width === 375 || viewport.width === 390 || viewport.width === 500)) {
              console.log(
                `${label} mid-scroll bar ${measured.barLeft?.toFixed(1)}-${measured.barRight?.toFixed(1)} list ${measured.listLeft?.toFixed(1)}-${measured.listRight?.toFixed(1)} text inset ${measured.textInset?.toFixed(1)}`,
              );
            }
            assert.equal(measured.countHits, false, `${label} ${place} 1 selected overlaps`);
            assert.equal(measured.selectHits, false, `${label} ${place} Select all overlaps`);
            assert.equal(measured.editHits, false, `${label} ${place} Edit overlaps`);
            assert.equal(measured.publishHits, false, `${label} ${place} Publish overlaps`);
            assert.equal(measured.unpublishHits, false, `${label} ${place} Unpublish overlaps`);
            assert.ok(measured.pagerHeight > 8, `${label} ${place} pager height ${measured.pagerHeight}`);
            assert.equal(measured.pageControlsDisplay, "flex", `${label} ${place} pager display ${measured.pageControlsDisplay}`);
            assert.ok(
              measured.pagerTop !== null && measured.pageInfoTop !== null && Math.abs(measured.pagerTop - measured.pageInfoTop) <= 8,
              `${label} ${place} pager tops ${measured.pagerTop} ${measured.pageInfoTop}`,
            );
            assert.ok(
              measured.pagerTop !== null && measured.perPageTop !== null && Math.abs(measured.pagerTop - measured.perPageTop) <= 8,
              `${label} ${place} per-page top ${measured.perPageTop} vs pager ${measured.pagerTop}`,
            );
            if (place === "end") {
              assert.ok(
                measured.barTop !== null && measured.pagerBottom !== null && measured.barTop >= measured.pagerBottom - 1,
                `${label} ${place} bar ${measured.barTop} is above pager ${measured.pagerBottom}`,
              );
            }
            assert.ok(
              measured.scrollWidth <= measured.clientWidth + 1,
              `${label} ${place} overflow ${measured.scrollWidth} vs ${measured.clientWidth}`,
            );
            assert.equal(measured.through, true, `${label} ${place} row text shows through the bar`);
            if (viewport.width === 375 || viewport.width === 500) {
              assert.equal(measured.empty.position, "static", `${label} empty drawer bar ${measured.empty.position}`);
              assert.equal(measured.empty.background, "rgba(0, 0, 0, 0)", `${label} empty drawer bar painted ${measured.empty.background}`);
              assert.ok((measured.empty.height ?? 99) < 8, `${label} empty drawer bar height ${measured.empty.height}`);
              assert.ok(
                measured.empty.right !== null && measured.empty.contentRight !== null && measured.empty.right <= measured.empty.contentRight + 1,
                `${label} empty bar right ${measured.empty.right} past ${measured.empty.contentRight}`,
              );
            }
          }
        }
      }
      await page.setViewportSize({ width: 500, height: 900 });
      await page.goto(`${origin}/overlap`, { waitUntil: "load" });
      const at500 = await page.evaluate(() => {
        const bar = document.getElementById("empty-bar");
        const pad = document.getElementById("drawer-pad");
        const rect = bar instanceof HTMLElement ? bar.getBoundingClientRect() : null;
        const padRect = pad instanceof HTMLElement ? pad.getBoundingClientRect() : null;
        const padRight = pad instanceof HTMLElement ? Number.parseFloat(getComputedStyle(pad).paddingRight) : 0;
        return {
          position: bar instanceof HTMLElement ? getComputedStyle(bar).position : "missing",
          height: rect?.height ?? null,
          right: rect?.right ?? null,
          contentRight: padRect ? padRect.right - padRight : null,
        };
      });
      assert.equal(at500.position, "static", `500 empty bar ${at500.position}`);
      assert.ok((at500.height ?? 99) < 8, `500 empty bar height ${at500.height}`);
      assert.ok(at500.right !== null && at500.contentRight !== null && at500.right <= at500.contentRight + 1, `500 empty bar right ${at500.right} past ${at500.contentRight}`);
    } finally {
      await browser.close();
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test("collection lists are cards at 375 and 500 and stay tables at 1280", async () => {
  const { server, origin } = await serve();
  try {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      for (const theme of ["light", "dark"]) {
        for (const width of [375, 500, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(`${origin}/fixture`, { waitUntil: "load" });
          await page.waitForFunction(() => document.documentElement.dataset.cardsReady === "1");
          await page.evaluate((value) => {
            document.documentElement.dataset.theme = value;
          }, theme);
          const label = `${theme} ${width}`;
          const measured = await page.evaluate(() => {
            const read = (id) => {
              const list = document.getElementById(id);
              const table = list?.querySelector("table");
              const row = list?.querySelector("tbody tr");
              const title = row?.querySelector("td[data-card-title]");
              const link = title?.querySelector("a[href]");
              const menuLink = title?.querySelector(".snicol-cms-row-menu a");
              const pairs = [...(row?.querySelectorAll("td[data-label]") ?? [])].map((cell) => {
                const before = getComputedStyle(cell, "::before");
                return {
                  label: cell.getAttribute("data-label"),
                  content: before.content,
                  labelColor: before.color,
                  valueColor: getComputedStyle(cell).color,
                  text: cell.textContent.replace(/\s+/g, " ").trim(),
                };
              });
              const cells = [...(row?.querySelectorAll("td") ?? [])].map((cell) => cell.getBoundingClientRect().top);
              const menu = title?.querySelector(".snicol-cms-row-menu");
              return {
                layout: list?.dataset.listLayout ?? null,
                display: table instanceof HTMLElement ? getComputedStyle(table).display : null,
                href: link instanceof HTMLAnchorElement ? link.getAttribute("href") : null,
                menuHref: menuLink instanceof HTMLAnchorElement ? menuLink.getAttribute("href") : null,
                menuDisplay: menu instanceof HTMLElement ? getComputedStyle(menu).display : null,
                actions: menu instanceof HTMLElement ? menu.querySelector("summary")?.getAttribute("aria-label") : null,
                items: [...(menu?.querySelectorAll("[role='menuitem']") ?? [])].map((item) => item.textContent.trim()),
                pairs,
                tops: cells,
                scrollWidth: document.documentElement.scrollWidth,
                clientWidth: document.documentElement.clientWidth,
              };
            };
            return { posts: read("posts"), media: read("media"), users: read("users") };
          });
          for (const name of ["posts", "media", "users"]) {
            const list = measured[name];
            assert.ok(
              list.scrollWidth <= list.clientWidth + 1,
              `${label} ${name} page scroll ${list.scrollWidth} vs ${list.clientWidth}`,
            );
            if (width <= 640) {
              assert.equal(list.layout, "cards", `${label} ${name} layout`);
              assert.equal(list.display, "block", `${label} ${name} table`);
              assert.ok(list.href, `${label} ${name} title link`);
              assert.equal(list.menuHref, list.href, `${label} ${name} edit href`);
              assert.equal(list.menuDisplay, "block", `${label} ${name} menu`);
              assert.match(list.actions ?? "", /^Actions for /, `${label} ${name} actions name`);
              assert.deepEqual(list.items, ["Edit", "Select", "Delete"], `${label} ${name} menu items`);
              assert.ok(list.pairs.length >= 1, `${label} ${name} pairs`);
              for (const pair of list.pairs) {
                assert.ok(pair.label && pair.label.length > 0, `${label} ${name} label`);
                assert.equal(pair.content, `"${pair.label}"`, `${label} ${name} label content ${pair.content}`);
                assert.notEqual(pair.labelColor, pair.valueColor, `${label} ${name} label and value color`);
                assert.ok(pair.text.includes(pair.label) === false || pair.text.length > pair.label.length, `${label} ${name} value`);
              }
            } else {
              assert.equal(list.display, "table", `${label} ${name} table`);
              assert.equal(list.menuDisplay, "none", `${label} ${name} menu hidden`);
              const tops = list.tops.filter((top) => Number.isFinite(top));
              assert.ok(tops.length >= 2, `${label} ${name} cells`);
              assert.ok(Math.max(...tops) - Math.min(...tops) <= 2, `${label} ${name} row tops ${tops.join(",")}`);
              for (const pair of list.pairs) {
                assert.equal(pair.content, "none", `${label} ${name} desktop label ${pair.content}`);
              }
            }
          }
          if (width <= 640) {
            const card = page.locator("#posts tbody tr").first();
            const box = card.locator(".cell-_select input");
            if (width === 375) {
              const viewLink = await page.evaluate(() => {
                const row = document.querySelector("#posts tbody tr");
                const link = row?.querySelector(".snicol-cms-view-post");
                if (!(row instanceof HTMLElement) || !(link instanceof HTMLElement)) return null;
                const rowStyle = getComputedStyle(row);
                const contentWidth = row.clientWidth - Number.parseFloat(rowStyle.paddingLeft) - Number.parseFloat(rowStyle.paddingRight);
                const range = document.createRange();
                range.selectNodeContents(link);
                const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
                const style = getComputedStyle(link);
                return {
                  linkWidth: link.getBoundingClientRect().width,
                  contentWidth,
                  lines: new Set(rects.map((rect) => Math.round(rect.top))).size,
                  lineBox: rects[0]?.height ?? 0,
                  decoration: style.textDecorationLine,
                  thickness: style.textDecorationThickness,
                };
              });
              assert.ok(viewLink, `${label} view post link`);
              assert.ok(
                Math.abs(viewLink.linkWidth - viewLink.contentWidth) <= 1,
                `${label} view post width ${viewLink.linkWidth} vs card ${viewLink.contentWidth}`,
              );
              assert.equal(viewLink.lines, 1, `${label} view post lines ${viewLink.lines}`);
              assert.ok(viewLink.lineBox > 0 && viewLink.lineBox < 32, `${label} view post line box ${viewLink.lineBox}`);
              assert.equal(viewLink.decoration, "underline", `${label} view post decoration ${viewLink.decoration}`);
              assert.equal(viewLink.thickness, "1px", `${label} view post thickness ${viewLink.thickness}`);
            }
            assert.equal(await box.isChecked(), false, `${label} starts clear`);
            await card.locator(".snicol-cms-row-menu__button").click();
            await card.locator(".snicol-cms-row-menu__list").waitFor();
            const deleteItem = card.locator("[data-snicol-action='delete']");
            const danger = await deleteItem.evaluate((button) => {
              const swatch = document.createElement("span");
              swatch.style.color = "var(--destructive)";
              document.body.append(swatch);
              const token = getComputedStyle(swatch).color;
              swatch.remove();
              const edit = button.parentElement?.querySelector("a");
              return {
                token,
                color: getComputedStyle(button).color,
                edit: edit instanceof HTMLElement ? getComputedStyle(edit).color : null,
              };
            });
            assert.equal(danger.color, danger.token, `${label} delete color ${danger.color}`);
            assert.notEqual(danger.color, danger.edit, `${label} delete matches edit`);
            const exposed = await deleteItem.evaluate((button) => {
              const box = button.getBoundingClientRect();
              const point = { x: box.left + box.width / 2, y: box.top + Math.min(box.height / 2, box.height - 2) };
              const top = document.elementFromPoint(point.x, point.y);
              const clips = [];
              let node = button.parentElement;
              while (node) {
                const style = getComputedStyle(node);
                const clipping = [style.overflowX, style.overflowY].some((value) => value !== "visible");
                if (clipping) {
                  const frame = node.getBoundingClientRect();
                  const cut =
                    box.bottom > frame.bottom + 0.5 ||
                    box.top < frame.top - 0.5 ||
                    box.right > frame.right + 0.5 ||
                    box.left < frame.left - 0.5;
                  if (cut) clips.push(`${node.tagName}.${String(node.className).slice(0, 40)} ${style.overflowX}/${style.overflowY}`);
                }
                node = node.parentElement;
              }
              return {
                hit: top === button || (top instanceof Node && button.contains(top)),
                clips,
                inView: box.top >= -1 && box.bottom <= window.innerHeight + 1,
              };
            });
            assert.equal(exposed.hit, true, `${label} delete is covered`);
            assert.deepEqual(exposed.clips, [], `${label} delete clipped ${exposed.clips.join("; ")}`);
            assert.equal(exposed.inView, true, `${label} delete is off screen`);
            await deleteItem.hover();
            const hoverBackground = await deleteItem.evaluate((button) => getComputedStyle(button).backgroundColor);
            assert.notEqual(hoverBackground, "rgba(0, 0, 0, 0)", `${label} delete hover`);
            await deleteItem.focus();
            const focusBackground = await deleteItem.evaluate((button) => getComputedStyle(button).backgroundColor);
            assert.notEqual(focusBackground, "rgba(0, 0, 0, 0)", `${label} delete focus`);
            await card.locator("[data-snicol-action='select']").click();
            assert.equal(await box.isChecked(), true, `${label} select`);
            const viewPost = await page.evaluate(() => {
              const cell = document.querySelector("#posts .cell-viewPost");
              if (!(cell instanceof HTMLElement)) return null;
              return { label: cell.getAttribute("data-label"), before: getComputedStyle(cell, "::before").content };
            });
            assert.equal(viewPost?.label, null, `${label} view post label`);
            assert.equal(viewPost?.before, "none", `${label} view post marker ${viewPost?.before}`);
            await card.locator(".snicol-cms-row-menu__button").click();
            const deleted = page.locator(".collection-list__list-selection .list-selection__button", { hasText: "Delete" });
            await deleted.evaluate((button) => {
              button.addEventListener("click", () => {
                button.dataset.tapped = "1";
              });
            });
            await card.locator("[data-snicol-action='delete']").click();
            await page.waitForFunction(() => {
              const button = document.querySelector(".collection-list__list-selection .list-selection__button");
              return [...document.querySelectorAll(".collection-list__list-selection .list-selection__button")].some(
                (node) => node.textContent.trim() === "Delete" && node.dataset.tapped === "1",
              );
            });
            assert.equal(await box.isChecked(), true, `${label} delete keeps the row selected`);
            assert.equal(await deleted.getAttribute("data-tapped"), "1", `${label} delete`);
          }
        }
      }
    } finally {
      await browser.close();
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test("a list that cannot be cards scrolls inside the table", async () => {
  const { server, origin } = await serve();
  try {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setViewportSize({ width: 375, height: 800 });
      await page.goto(`${origin}/scroll`, { waitUntil: "load" });
      await page.waitForFunction(() => document.documentElement.dataset.listMode === "scroll");
      const measured = await page.evaluate(() => {
        const frame = document.querySelector("#wide .table");
        const table = frame?.querySelector("table");
        const first = frame?.querySelector("tbody td");
        const title = frame?.querySelector("tbody .cell-name");
        const notes = frame?.querySelector("tbody .cell-notes");
        if (!(frame instanceof HTMLElement) || !(table instanceof HTMLElement) || !(first instanceof HTMLElement) || !(title instanceof HTMLElement) || !(notes instanceof HTMLElement)) return null;
        const notesBefore = notes.getBoundingClientRect().left;
        frame.scrollLeft = 120;
        const frameBox = frame.getBoundingClientRect();
        const firstBox = first.getBoundingClientRect();
        const titleBox = title.getBoundingClientRect();
        const notesAfter = notes.getBoundingClientRect().left;
        return {
          display: getComputedStyle(table).display,
          sticky: getComputedStyle(first).position,
          titleSticky: getComputedStyle(title).position,
          frameScroll: frame.scrollWidth > frame.clientWidth + 8,
          pageScroll: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
          pinned: Math.abs(firstBox.left - frameBox.left) <= 1,
          titlePinned: Math.abs(titleBox.left - firstBox.right) <= 1,
          titleEdge: getComputedStyle(title).boxShadow,
          selectEdge: getComputedStyle(first).boxShadow,
          notesMoved: notesBefore - notesAfter > 40,
          menu: document.querySelector(".snicol-cms-row-menu") instanceof HTMLElement,
        };
      });
      assert.ok(measured, "scroll fixture");
      assert.equal(measured.display, "table", `scroll display ${measured.display}`);
      assert.equal(measured.sticky, "sticky", `pinned column ${measured.sticky}`);
      assert.equal(measured.titleSticky, "sticky", `title column ${measured.titleSticky}`);
      assert.equal(measured.frameScroll, true, "table does not scroll inside the frame");
      assert.equal(measured.pageScroll, true, "the page scrolls sideways");
      assert.equal(measured.pinned, true, "the checkbox leaves the frame");
      assert.equal(measured.titlePinned, true, "the title slides under the checkbox");
      assert.notEqual(measured.titleEdge, "none", "the title column has no edge");
      assert.equal(measured.selectEdge, "none", `checkbox edge ${measured.selectEdge}`);
      assert.equal(measured.notesMoved, true, "the notes column did not scroll");
      assert.equal(measured.menu, false, "scroll list has a card menu");
    } finally {
      await browser.close();
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test("the sign-in panel keeps 32px above the footer", async () => {
  const loginSamples = [];
  const viewport = await readFile(new URL("../packages/ui/src/site-viewport.ts", import.meta.url), "utf8");
  assert.match(viewport, /viewportFit:\s*"cover"/);
  const shellCss = await readFile(new URL("../packages/ui/src/styles/site-shell.css", import.meta.url), "utf8");
  assert.match(shellCss, /\.site-shell-main\s*\{[^}]*padding-bottom:\s*var\(--snicol-space-8\)\s*;/);
  assert.match(shellCss, /\.login-panel\s*\{[^}]*padding-bottom:\s*0\s*;/);
  assert.doesNotMatch(shellCss, /\.login-form[\s\S]*safe-area-inset-bottom/);
  assert.match(
    shellCss,
    /\.login-form\s+:is\(input:not\(\[type="hidden"\]\),\s*button\)\s*\{[^}]*min-block-size:\s*2\.75rem\s*;/,
  );
  const { server, origin } = await serve();
  try {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      const widths = [375, 393, 500, 768, 1280, 1440];
      const heights = [500, 700, 812, 852, 1000, 1200];
      for (const theme of ["light", "dark"]) {
        await page.setViewportSize({ width: 375, height: 700 });
        await page.goto(`${origin}/login`, { waitUntil: "load" });
        await page.evaluate((value) => {
          document.documentElement.dataset.theme = value;
        }, theme);
        await page.waitForFunction(() => {
          const main = document.querySelector(".site-shell-main");
          return main instanceof HTMLElement && getComputedStyle(main).paddingBottom === "32px";
        });
        for (const width of widths) {
          for (const height of heights) {
            await page.setViewportSize({ width, height });
            const measured = await page.evaluate(() => {
              const panel = document.querySelector(".login-panel");
              const main = document.querySelector(".site-shell-main");
              const form = document.querySelector(".login-form");
              const card = document.querySelector("#card");
              const footer = document.querySelector("#footer");
              const lead = document.querySelector("#lead");
              if (!(panel instanceof HTMLElement) || !(main instanceof HTMLElement) || !(form instanceof HTMLElement) || !(card instanceof HTMLElement) || !(footer instanceof HTMLElement) || !(lead instanceof HTMLElement)) {
                return null;
              }
              const texts = [];
              const visit = (rules) => {
                for (const rule of rules) {
                  texts.push(rule.cssText);
                  if ("cssRules" in rule && rule.cssRules) visit(rule.cssRules);
                }
              };
              for (const sheet of document.styleSheets) {
                try {
                  visit(sheet.cssRules);
                } catch {
                  /* a sheet that is still loading has no rules */
                }
              }
              const readGap = () => footer.getBoundingClientRect().top - card.getBoundingClientRect().bottom;
              lead.style.height = "0px";
              const restingGap = readGap();
              const overflows = document.documentElement.scrollHeight > document.documentElement.clientHeight + 1;
              lead.style.height = "2400px";
              const packedGap = readGap();
              lead.style.height = "0px";
              const input = form.querySelector('input:not([type="hidden"])');
              const button = form.querySelector("button");
              const firstLine = form.querySelector("p");
              const cardBox = card.getBoundingClientRect();
              if (!(input instanceof HTMLElement) || !(button instanceof HTMLElement) || !(firstLine instanceof HTMLElement)) return null;
              return {
                panelRule: texts.find((text) => text.includes(".site-shell-main") && text.includes("padding-bottom") && text.includes("--snicol-space-8")) ?? "",
                safeAreaRule: texts.find((text) => text.includes(".login-form") && text.includes("padding-bottom") && text.includes("safe-area-inset-bottom")) ?? "",
                loginRule: texts.find((text) => text.includes(".login-form") && text.includes("min-block-size") && text.includes(':is(input:not([type="hidden"]), button)')) ?? "",
                formPad: Number.parseFloat(getComputedStyle(form).paddingBottom),
                panelPad: Number.parseFloat(getComputedStyle(panel).paddingBottom),
                mainPad: Number.parseFloat(getComputedStyle(main).paddingBottom),
                cardPadBottom: Number.parseFloat(getComputedStyle(card).paddingBottom),
                restingGap,
                packedGap,
                overflows,
                pageScroll: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
                cardLeft: cardBox.left,
                cardHeight: cardBox.height,
                inputHeight: input.getBoundingClientRect().height,
                buttonHeight: button.getBoundingClientRect().height,
                padBelowButton: cardBox.bottom - button.getBoundingClientRect().bottom,
                padAboveLine: firstLine.getBoundingClientRect().top - cardBox.top,
                viewport: document.querySelector('meta[name="viewport"]')?.getAttribute("content") ?? "",
              };
            });
            const label = `${theme} ${width}x${height}`;
            assert.ok(measured, `${label} login fixture`);
            assert.match(measured.viewport, /viewport-fit=cover/, `${label} viewport ${measured.viewport}`);
            assert.match(measured.panelRule, /padding-bottom:\s*var\(--snicol-space-8\)/, `${label} shell rule ${measured.panelRule}`);
            assert.equal(measured.safeAreaRule, "", `${label} safe-area rule ${measured.safeAreaRule}`);
            assert.match(measured.loginRule, /min-block-size:\s*2\.75rem/, `${label} login rule ${measured.loginRule}`);
            assert.ok(measured.inputHeight >= 44, `${label} input height ${measured.inputHeight}`);
            assert.ok(measured.buttonHeight >= 44, `${label} button height ${measured.buttonHeight}`);
            assert.ok(Math.abs(measured.padBelowButton - 24) <= 0.5, `${label} pad below button ${measured.padBelowButton}`);
            assert.ok(Math.abs(measured.padBelowButton - measured.cardPadBottom) <= 0.5, `${label} pad below button vs card padding ${measured.padBelowButton} ${measured.cardPadBottom}`);
            assert.ok(Math.abs(measured.padAboveLine - measured.padBelowButton) <= 0.5, `${label} pad above line ${measured.padAboveLine}`);
            assert.equal(measured.panelPad, 0, `${label} panel padding ${measured.panelPad}`);
            assert.equal(measured.mainPad, 32, `${label} main padding ${measured.mainPad}`);
            assert.equal(measured.formPad, 0, `${label} form padding ${measured.formPad}`);
            assert.equal(measured.pageScroll, true, `${label} horizontal scroll`);
            assert.ok(measured.restingGap + 0.5 >= 32, `${label} resting gap ${measured.restingGap}`);
            assert.ok(Math.abs(measured.packedGap - 32) <= 0.5, `${label} packed gap ${measured.packedGap}`);
            if (measured.overflows) {
              assert.ok(Math.abs(measured.restingGap - 32) <= 0.5, `${label} overflow gap ${measured.restingGap}`);
            }
            const framePad = width <= 800 ? 16 : 24;
            const frame = Math.min(width, 1120);
            const expectedLeft = (width - frame) / 2 + framePad;
            assert.ok(Math.abs(measured.cardLeft - expectedLeft) <= 1, `${label} card left ${measured.cardLeft} vs ${expectedLeft}`);
            if (process.env.SNICOL_TAP_MEASURE && (width === 375 || width === 1280) && height === 812) {
              loginSamples.push({
                theme,
                width,
                height,
                cardHeight: measured.cardHeight,
                cardToFooterGap: measured.packedGap,
                restingGap: measured.restingGap,
                paddingTop: measured.padAboveLine,
                paddingBottom: measured.padBelowButton,
                inputHeight: measured.inputHeight,
                buttonHeight: measured.buttonHeight,
                overflows: measured.overflows,
              });
            }
          }
        }
      }
    } finally {
      await browser.close();
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
  if (process.env.SNICOL_TAP_MEASURE) writeFileSync("/tmp/login-measure.json", JSON.stringify(loginSamples));
});

test("doc controls keep the more menu with the buttons at 375 and 1280", async () => {
  const { server, origin } = await serve();
  try {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      const response = await page.goto(`${origin}/controls`, { waitUntil: "load" });
      assert.equal(response?.status(), 200);
      for (const theme of ["light", "dark"]) {
        await page.evaluate((value) => {
          document.documentElement.dataset.theme = value;
        }, theme);
        for (const width of [1280, 375]) {
          await page.setViewportSize({ width, height: 900 });
          const measured = await page.evaluate(() => {
            const box = (node) => {
              const rect = node.getBoundingClientRect();
              return {
                top: rect.top,
                bottom: rect.bottom,
                left: rect.left,
                right: rect.right,
                cy: (rect.top + rect.bottom) / 2,
              };
            };
            const read = (id, buttonIds) => {
              const created = document.getElementById(`${id}-created`);
              const wrap = document.getElementById(`${id}-wrap`);
              const more = document.getElementById(`${id}-more`);
              const divider = document.getElementById(`${id}-divider`);
              const buttons = buttonIds.map((buttonId) => document.getElementById(`${id}-${buttonId}`));
              if (!(created instanceof HTMLElement) || !(wrap instanceof HTMLElement) || !(more instanceof HTMLElement) || !(divider instanceof HTMLElement)) {
                return null;
              }
              if (buttons.some((button) => !(button instanceof HTMLElement))) return null;
              const content = wrap.parentElement?.querySelector(".doc-controls__content");
              const wrapStyle = getComputedStyle(wrap);
              const contentStyle = content instanceof HTMLElement ? getComputedStyle(content) : null;
              const border = parseFloat(wrapStyle.borderTopWidth) || 0;
              return {
                created: box(created),
                more: box(more),
                buttons: buttons.map((button) => box(button)),
                divider: box(divider),
                borderY: wrap.getBoundingClientRect().top + border / 2,
                belowMeta: parseFloat(contentStyle?.paddingBottom ?? "0"),
                aboveControls: parseFloat(wrapStyle.paddingTop),
              };
            };
            return {
              scroll: document.documentElement.scrollWidth,
              client: document.documentElement.clientWidth,
              posts: read("posts", ["draft", "publish"]),
              save: read("save", ["save"]),
            };
          });
          const label = `${theme} ${width}`;
          assert.ok(measured?.posts && measured.save, `${label} controls fixture`);
          assert.ok(measured.scroll <= measured.client + 1, `${label} overflow ${measured.scroll} > ${measured.client}`);
          for (const [name, bar] of [["posts", measured.posts], ["save", measured.save]]) {
            for (const button of bar.buttons) {
              assert.ok(bar.borderY <= button.top || bar.borderY >= button.bottom, `${label} ${name} border cuts a button`);
              assert.ok(bar.divider.cy <= button.top || bar.divider.cy >= button.bottom, `${label} ${name} divider cuts a button`);
            }
            assert.ok(bar.borderY <= bar.more.top || bar.borderY >= bar.more.bottom, `${label} ${name} border cuts the more menu`);
            if (width === 375) {
              for (const button of bar.buttons) {
                assert.ok(Math.abs(bar.more.cy - button.cy) <= 2, `${label} ${name} more menu is ${bar.more.cy - button.cy}px off the button`);
              }
              const rowTop = Math.min(bar.more.top, ...bar.buttons.map((button) => button.top));
              const gap = rowTop - bar.created.bottom;
              assert.ok(Math.abs(gap - (bar.belowMeta + bar.aboveControls)) <= 1.5, `${label} ${name} gap ${gap} is not the token padding ${bar.belowMeta}+${bar.aboveControls}`);
            } else {
              const mid = bar.buttons.reduce((sum, button) => sum + button.cy, 0) / bar.buttons.length;
              assert.ok(Math.abs(bar.more.cy - mid) <= 2, `${label} ${name} more menu left the desktop group`);
              assert.equal(bar.aboveControls, 0, `${label} ${name} phone padding reached 1280`);
            }
          }
        }
      }
    } finally {
      await browser.close();
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test("the CMS dashboard keeps a space-6 gap between the description and Collections", async () => {
  const { server, origin } = await serve();
  try {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      for (const theme of ["light", "dark"]) {
        for (const width of [1280, 500, 375]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(`${origin}/dashboard`, { waitUntil: "load" });
          await page.evaluate((value) => {
            document.documentElement.dataset.theme = value;
          }, theme);
          await page.waitForFunction(() => {
            const collections = document.getElementById("collections");
            return collections instanceof HTMLElement && getComputedStyle(collections).marginTop === "24px";
          });
          const measured = await page.evaluate(() => {
            const intro = document.getElementById("intro");
            const collections = document.getElementById("collections");
            if (!(intro instanceof HTMLElement) || !(collections instanceof HTMLElement)) return null;
            return {
              gap: collections.getBoundingClientRect().top - intro.getBoundingClientRect().bottom,
              marginTop: getComputedStyle(collections).marginTop,
              introMarginBottom: getComputedStyle(intro).marginBottom,
              scrollWidth: document.documentElement.scrollWidth,
              clientWidth: document.documentElement.clientWidth,
            };
          });
          const label = `${theme} ${width}`;
          assert.ok(measured, `${label} dashboard fixture`);
          assert.equal(measured.marginTop, "24px", `${label} collections margin ${measured.marginTop}`);
          assert.equal(measured.introMarginBottom, "0px", `${label} intro margin ${measured.introMarginBottom}`);
          assert.ok(Math.abs(measured.gap - 24) <= 1, `${label} description gap ${measured.gap}`);
        }
      }
    } finally {
      await browser.close();
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});
