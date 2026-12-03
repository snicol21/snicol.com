import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "node:test";
import { pageArtIdFromPath, pageArtIds } from "../page-art";
import { pageIcons } from "../site-icons";
import { DirectoryArt, MenuArt, NavArt, PageHeaderMark } from "./page-marks";

test("header art is a 48px picture with a 96px webp source and a png fallback", () => {
  const markup = renderToStaticMarkup(createElement(PageHeaderMark, { path: "/notes/pins" }));
  assert.match(markup, /srcSet="\/icons\/notes-48\.webp 48w, \/icons\/notes-96\.webp 96w"/);
  assert.match(markup, /type="image\/webp"/);
  assert.match(markup, /src="\/icons\/notes-48\.png"/);
  assert.match(markup, /srcSet="\/icons\/notes-48\.png 48w, \/icons\/notes-96\.png 96w"/);
  assert.match(markup, /width="48"/);
  assert.match(markup, /height="48"/);
  assert.match(markup, /alt=""/);
  assert.match(markup, /aria-hidden="true"/);
  assert.equal(pageArtIdFromPath("/blog/big-o"), "blog");
  assert.equal(pageArtIdFromPath("/cms/collections/posts"), "cms");
  assert.equal(pageArtIdFromPath("/"), undefined);
});

test("directory art uses the 160 and 320 files", () => {
  const markup = renderToStaticMarkup(createElement(DirectoryArt, { path: "/portfolio" }));
  assert.match(markup, /\/icons\/portfolio-160\.webp 160w/);
  assert.match(markup, /\/icons\/portfolio-320\.webp 320w/);
  assert.match(markup, /src="\/icons\/portfolio-160\.png"/);
  assert.match(markup, /width="160"/);
  assert.match(markup, /loading="lazy"/);
});

test("the desktop nav art waits for the wide breakpoint and the menu art does not", () => {
  const nav = renderToStaticMarkup(createElement(NavArt, { path: "/" }));
  assert.match(nav, /media="\(min-width: 50\.0625rem\)"/);
  assert.match(nav, /\/icons\/home-32\.webp 2x/);
  assert.match(nav, /\/icons\/home-16\.webp 1x/);
  const navImage = nav.match(/<img\b[^>]*>/)?.[0] ?? "";
  assert.match(
    navImage,
    /src="data:image\/svg\+xml,%3Csvg%20xmlns=%27http:\/\/www\.w3\.org\/2000\/svg%27%20width=%2716%27%20height=%2716%27\/%3E"/,
  );
  assert.doesNotMatch(navImage, /srcset=/i);
  assert.doesNotMatch(nav, /src="\/icons\/home/);
  assert.doesNotMatch(nav, /spencer_profile_cartoon\.jpg/);
  const menu = renderToStaticMarkup(createElement(MenuArt, { path: "/blog" }));
  assert.doesNotMatch(menu, /media=/);
  assert.match(menu, /src="\/icons\/blog-16\.png"/);
  assert.match(menu, /\/icons\/blog-32\.png 2x/);
  assert.equal(pageArtIds.includes("home" as never), false);
});

test("page favicons are the raster files and the nav source does not name the profile jpg", () => {
  for (const id of pageArtIds) {
    const icons = pageIcons(id);
    assert.deepEqual(
      icons.icon.map((icon) => icon.url),
      [`/icons/${id}-favicon-32.png`],
    );
    assert.equal(icons.apple.url, `/icons/${id}-apple-touch-180.png`);
  }
  const nav = readFileSync(new URL("./site-nav.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(nav, /spencer_profile_cartoon\.jpg/);
});
