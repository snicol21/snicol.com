import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Posts } from "../collections/Posts";
import { publishedSlug, ViewPostCell, ViewPostControl, ViewPostLink } from "./view-post";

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

test("the list cell and the editor control follow the published document", async () => {
  const cell = html(createElement(ViewPostCell, { rowData: { _status: "draft", slug: "hidden-draft" } }));
  assert.match(cell, /aria-disabled="true"/);

  const published = await ViewPostControl({
    id: 4,
    payload: {
      findByID: async () => ({ _status: "published", slug: "big-o-notation" }),
    },
  });
  assert.match(html(published), /href="\/blog\/big-o-notation"/);

  const draft = await ViewPostControl({
    id: 5,
    payload: {
      findByID: async () => ({ _status: "draft", slug: "hidden-draft" }),
    },
  });
  assert.match(html(draft), /aria-disabled="true"/);
  assert.doesNotMatch(html(draft), /href=/);
});

test("the posts editor adds the link before document controls and does not replace the root view", () => {
  const edit = Posts.admin?.components?.edit;
  assert.deepEqual(edit?.beforeDocumentControls, ["/admin/view-post#ViewPostControl"]);
  assert.equal(Posts.admin?.components?.Description, "/admin/document#CmsDocumentHeader");
  assert.equal(Posts.admin?.components?.views?.list?.Component, "/admin/collection-list#CmsCollectionList");
  assert.equal(Posts.admin?.components?.views?.edit, undefined);
  assert.ok(edit);
  assert.equal("root" in edit, false);
  const viewPost = Posts.fields.find((field) => "name" in field && field.name === "viewPost");
  assert.equal(viewPost && "admin" in viewPost && viewPost.admin?.components?.Cell, "/admin/view-post#ViewPostCell");
});
