import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { test } from "node:test";
import { chromium, webkit } from "playwright";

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
        ],
        [[
          { select: true },
          { name: "title", value: '<a href="/short">Short title</a>' },
          { name: "_status", value: "Published" },
          { name: "publishedAt", value: "June 2nd 2024, 3:30 PM" },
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
            <div class="page-controls">
              <div class="paginator" id="pager">1-12 of 12 / Per Page</div>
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

function serve() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/fixture" || url.pathname === "/stack" || url.pathname === "/overlap") {
      const pages = new Map([
        ["/fixture", fixture],
        ["/stack", stackFixture],
        ["/overlap", overlapFixture],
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
            const link = entry.querySelector("a");
            return control instanceof HTMLElement && link instanceof HTMLElement
              ? Math.round((controlCenter(control) - lineCenter(link)) * 10) / 10
              : null;
          });
          const headerControl = document.querySelector("#posts #heading-_select input");
          const headerLabel = document.querySelector("#posts #heading-title .sort-column__label");
          const headerOffset = headerControl instanceof HTMLElement && headerLabel instanceof HTMLElement
            ? Math.round((controlCenter(headerControl) - lineCenter(headerLabel)) * 10) / 10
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
          assert.ok(list.gap >= -0.5, `${theme} ${width} ${name} gap ${list.gap}`);
          assert.equal(list.columnsHit, true, `${theme} ${width} ${name} columns button`);
          assert.ok(list.hits.length >= 2, `${theme} ${width} ${name} sort buttons`);
          for (const hit of list.hits) {
            assert.ok(hit.width >= 44 && hit.height >= 44, `${theme} ${width} ${name} sort box ${hit.width}x${hit.height}`);
            assert.equal(hit.beside, true, `${theme} ${width} ${name} sort beside label`);
            assert.equal(hit.hit, true, `${theme} ${width} ${name} sort hit target`);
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
            assert.notEqual(list.titleColor, list.metaColor, `${theme} ${width} ${name} title and meta color`);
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
          assert.ok(Math.abs(measured.headerOffset) <= 2, `${theme} ${width} header offset ${measured.headerOffset}`);
          if (width <= 390) {
            assert.ok(measured.posts.headerRows <= 2, `${theme} ${width} posts headers ${JSON.stringify(measured.posts.headerBoxes)}`);
            assert.ok(measured.users.headerRows <= 2, `${theme} ${width} users headers w=${measured.users.listWidth} ${JSON.stringify(measured.users.headerBoxes)}`);
            assert.ok(measured.media.headerRows <= 3, `${theme} ${width} media headers ${JSON.stringify(measured.media.headerBoxes)}`);
          }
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
