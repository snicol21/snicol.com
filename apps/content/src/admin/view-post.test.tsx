import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Posts } from "../collections/Posts";
import { listViewTarget, publishedSlug, ViewPostCell, ViewPostLink } from "./view-post";

function html(node: ReactNode): string {
  return renderToStaticMarkup(node);
}

test("view post links a published slug and disables anything else", () => {
  const enabled = html(createElement(ViewPostLink, { slug: "big-o-notation" }));
  assert.match(enabled, /href="\/blog\/big-o-notation"/);
  assert.doesNotMatch(enabled, /target=/);
  assert.doesNotMatch(enabled, /aria-disabled/);

  const disabled = html(createElement(ViewPostLink, { slug: undefined }));
  assert.match(disabled, /aria-disabled="true"/);
  assert.match(disabled, /role="link"/);
  assert.match(disabled, /title="Not published yet"/);
  assert.doesNotMatch(disabled, /href=/);

  assert.equal(publishedSlug({ _status: "published", slug: "big-o-notation" }), "big-o-notation");
  assert.equal(publishedSlug({ _status: "draft", slug: "big-o-notation" }), undefined);
  assert.equal(publishedSlug({ _status: "published", slug: "Bad Slug" }), undefined);
});

test("the list cell follows the published document", () => {
  const draft = html(createElement(ViewPostCell, { rowData: { _status: "draft", slug: "hidden-draft" } }));
  assert.match(draft, /aria-disabled="true"/);
  assert.doesNotMatch(draft, /href=/);

  const published = html(createElement(ViewPostCell, { rowData: { _status: "published", slug: "big-o-notation" } }));
  assert.match(published, /href="\/blog\/big-o-notation"/);
});

test("a saved draft on a published post looks up the live slug", () => {
  assert.deepEqual(listViewTarget({ id: 4, _status: "published", slug: "big-o-notation" }), {
    kind: "live",
    slug: "big-o-notation",
  });
  assert.deepEqual(listViewTarget({ id: 4, _status: "draft", _displayStatus: "changed", slug: "draft-slug" }), {
    kind: "lookup",
    id: 4,
  });
  assert.deepEqual(listViewTarget({ id: 5, _status: "draft", _displayStatus: "draft", slug: "hidden-draft" }), {
    kind: "unpublished",
  });
});

test("the post page header owns the live link and the edit view stays in place", async () => {
  assert.equal(Posts.admin?.components?.Description, "/admin/document#CmsDocumentHeader");
  assert.equal(Posts.admin?.components?.views?.list?.Component, "/admin/collection-list#CmsCollectionList");
  assert.equal(Posts.admin?.components?.views?.edit, undefined);
  assert.equal(Posts.admin?.components?.edit, undefined);
  const viewPost = Posts.fields.find((field) => "name" in field && field.name === "viewPost");
  assert.equal(viewPost && "admin" in viewPost && viewPost.admin?.components?.Cell, "/admin/view-post#ViewPostCell");
  const header = await readFile(new URL("./document.tsx", import.meta.url), "utf8");
  assert.match(header, /editDepth > 1/);
  assert.match(header, /collectionSlug === "posts" \? <ViewPostEditorLink \/>/);
});
