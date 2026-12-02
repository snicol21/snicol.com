import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "node:test";
import { pageMarkIdFromPath, pageMarkIds, pageMarks } from "../page-mark-data";
import { pageIcons } from "../site-icons";
import {
  BookOpen,
  Briefcase,
  FileText,
  LayoutDashboard,
  LogIn,
  LogOut,
  PageHeaderMark,
  PageMark,
  Palette,
  PenLine,
  SquarePen,
  SquareTerminal,
  StickyNote,
  Sun,
  User,
} from "./page-marks";

const named = [
  ["blog", PenLine],
  ["notes", StickyNote],
  ["journal", BookOpen],
  ["portfolio", Briefcase],
  ["design", Palette],
  ["cli", SquareTerminal],
  ["about", User],
  ["now", Sun],
  ["resume", FileText],
  ["login", LogIn],
  ["admin", LayoutDashboard],
  ["cms", SquarePen],
  ["sign-out", LogOut],
] as const;

test("each named mark is a 16-unit stroke icon and stays hidden from the accessible name", () => {
  for (const [id, Mark] of named) {
    const markup = renderToStaticMarkup(createElement(Mark));
    assert.match(markup, /aria-hidden="true"/, id);
    assert.match(markup, /viewBox="0 0 16 16"/, id);
    assert.match(markup, /stroke-width="1\.5"/, id);
    assert.match(markup, /stroke-linecap="round"/, id);
    assert.match(markup, /stroke-linejoin="round"/, id);
    assert.match(markup, /stroke="currentColor"/, id);
    assert.equal(markup.includes("<title"), false, id);
    const firstPath = pageMarks[id].find((shape) => shape.kind === "path");
    if (firstPath && firstPath.kind === "path") assert.match(markup, new RegExp(firstPath.d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), id);
  }
  assert.equal(pageMarkIds.includes("sign-out" as never), false);
});

test("a depth-2 path uses its parent mark", () => {
  assert.equal(pageMarkIdFromPath("/blog/big-o"), "blog");
  assert.equal(pageMarkIdFromPath("/portfolio/snicol-com"), "portfolio");
  assert.equal(pageMarkIdFromPath("/design/motion"), "design");
  assert.equal(pageMarkIdFromPath("/cms/collections/posts"), "cms");
  assert.equal(pageMarkIdFromPath("/"), undefined);
  assert.equal(pageMarkIdFromPath("/blogger"), undefined);
  const markup = renderToStaticMarkup(createElement(PageHeaderMark, { path: "/notes/pins" }));
  assert.match(markup, /class="snicol-page-mark"/);
  assert.equal(markup, renderToStaticMarkup(createElement(StickyNote, { className: "snicol-page-mark" })));
  assert.equal(
    renderToStaticMarkup(createElement(PageMark, { path: "/journal/2026", className: "site-shell-mark" })),
    renderToStaticMarkup(createElement(BookOpen, { className: "site-shell-mark" })),
  );
});

test("page favicon links are root-absolute and keep the shared manifest", () => {
  for (const id of pageMarkIds) {
    const icons = pageIcons(id);
    assert.deepEqual(
      icons.icon.map((icon) => icon.url),
      [`/icons/${id}.svg`, `/icons/${id}-32.png`],
    );
    assert.equal(icons.apple.url, `/icons/${id}-apple-touch.png`);
    assert.equal(icons.other[0]?.url, "/site.webmanifest");
  }
});
