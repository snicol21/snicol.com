import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { canDeletePosts, canEditPosts, canUpdatePosts, pagesReadAccess } from "./access";
import { Pages } from "./collections/Pages";
import { aboutPageSeed } from "./pages-seed";

const admin = { id: "1", roles: ["admin"] };
const editor = { id: "2", roles: ["editor"] };
const viewer = { id: "3", roles: ["viewer"] };
const granted = {
  blog: { read: true, update: true },
  note: { read: true, update: true },
  journal: { read: false, update: false },
};
const blogKey = { kind: "api-key", scopes: ["blog"], permissions: granted };

test("anonymous page reads see published pages only", () => {
  assert.deepEqual(pagesReadAccess(null), { _status: { equals: "published" } });
  assert.deepEqual(pagesReadAccess(undefined), { _status: { equals: "published" } });
  assert.equal(pagesReadAccess(admin), true);
  assert.equal(pagesReadAccess(editor), true);
  assert.equal(pagesReadAccess(viewer), true);
  assert.equal(pagesReadAccess(blogKey), true);
  assert.equal(canEditPosts(null), false);
  assert.equal(canUpdatePosts(viewer), false);
  assert.equal(canDeletePosts(editor), false);
  assert.equal(canEditPosts(editor), true);
});

test("the Pages collection matches Posts drafts, access, and CMS chrome", async () => {
  const source = await readFile(new URL("./collections/Pages.ts", import.meta.url), "utf8");
  assert.equal(Pages.slug, "pages");
  assert.equal(typeof Pages.versions === "object" && Pages.versions.drafts, true);
  assert.equal(Pages.admin?.components?.Description, "/admin/document#CmsDocumentHeader");
  assert.equal(Pages.admin?.components?.views?.list?.Component, "/admin/collection-list#CmsCollectionList");
  assert.match(source, /pagesReadAccess/);
  assert.match(source, /canEditPosts/);
  assert.match(source, /canUpdatePosts/);
  assert.match(source, /canDeletePosts/);
  assert.match(source, /name: "sections"/);
  assert.match(source, /slug: "text"/);
  assert.match(source, /slug: "image"/);
  assert.match(source, /slug: "cta"/);
  assert.match(source, /name: "paragraphs"/);
  assert.match(source, /name: "bullets"/);
  assert.match(source, /name: "leadPhoto"/);
  assert.match(source, /name: "sidebarPhoto"/);
});

test("the About seed keeps the current public copy, links, and portraits", () => {
  assert.equal(aboutPageSeed.slug, "about");
  assert.equal(aboutPageSeed.title, "About");
  assert.equal(
    aboutPageSeed.subtitle,
    "Spencer Nicol is a software engineer with an eye for design and a passion for automation.",
  );
  assert.equal(aboutPageSeed.leadPhoto.portrait, "family");
  assert.equal(aboutPageSeed.sidebarPhoto.portrait, "couple");
  const intro = aboutPageSeed.sections[0];
  assert.equal(intro?.blockType, "text");
  if (intro?.blockType === "text") {
    assert.equal(intro.aside, "From Salt Lake City.");
    assert.match(intro.paragraphs[0] ?? "", /more than a decade building software in healthcare/);
  }
  const photos = aboutPageSeed.sections[1];
  assert.equal(photos?.blockType, "image");
  if (photos?.blockType === "image") {
    assert.deepEqual(
      photos.images.map((image) => image.portrait),
      ["fishing", "stadium"],
    );
  }
  const links = aboutPageSeed.sections[2];
  assert.equal(links?.blockType, "cta");
  if (links?.blockType === "cta") {
    assert.deepEqual(
      links.links.map((link) => link.href),
      ["/resume", "/now", "/portfolio"],
    );
  }
  const role = aboutPageSeed.sections[3];
  assert.equal(role?.blockType, "text");
  if (role?.blockType === "text") {
    assert.equal(role.heading, "Principal Platform Engineer");
    assert.equal(role.subtitle, "Mayo Clinic Platform");
  }
});
