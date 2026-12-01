import assert from "node:assert/strict";
import { test } from "node:test";
import { privateCollectionCopy, toPrivateEntry } from "./private-entry";

const content = {
  root: {
    type: "root",
    children: [
      {
        type: "paragraph",
        version: 1,
        children: [{ type: "text", text: "A private sentence.", version: 1 }],
        direction: "ltr",
        format: "",
        indent: 0,
      },
    ],
    direction: "ltr",
    format: "",
    indent: 0,
    version: 1,
  },
};

test("a private entry keeps a valid document and drops a broken one", () => {
  const entry = toPrivateEntry({
    id: 3,
    title: "Field",
    slug: "field",
    excerpt: "Off the site.",
    updatedAt: "2026-02-02T00:00:00.000Z",
    content,
    cover: { url: "/cms/api/media/file/field.png", alt: "Field", width: 8, height: 8 },
  });
  assert.equal(entry?.slug, "field");
  assert.equal(entry?.cover?.url, "/cms/api/media/file/field.png");
  assert.equal(toPrivateEntry({ id: 3, title: "Field", slug: "Not Slug", updatedAt: "2026-02-02", content }), undefined);
  assert.equal(toPrivateEntry({ id: "3", title: "Field", slug: "field", updatedAt: "2026-02-02", content }), undefined);
});

test("notes and journal name their own list and path", () => {
  assert.deepEqual(privateCollectionCopy("notes"), {
    cue: "Read note",
    empty: "No notes yet.",
    path: "/notes",
    title: "Notes",
  });
  assert.equal(privateCollectionCopy("journal").path, "/journal");
  assert.equal(privateCollectionCopy("journal").cue, "Read entry");
});
