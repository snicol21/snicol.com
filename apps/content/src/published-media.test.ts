import assert from "node:assert/strict";
import { test } from "node:test";
import { mediaIdsInDocument } from "./published-media";

test("published media ids are the cover and the upload nodes, not the prose numbers", () => {
  const ids = mediaIdsInDocument({
    cover: 4,
    content: {
      root: {
        type: "root",
        version: 1,
        indent: 0,
        children: [
          {
            type: "paragraph",
            version: 1,
            indent: 2,
            children: [{ type: "text", text: "Hi", version: 1 }],
          },
          { type: "upload", relationTo: "media", value: 9, version: 1 },
          { type: "upload", relationTo: "media", value: { id: 11 }, version: 3 },
          { type: "relationship", relationTo: "media", value: 12, version: 1 },
        ],
      },
    },
  });
  assert.deepEqual([...ids].sort((left, right) => left - right), [4, 9, 11, 12]);
  assert.deepEqual(mediaIdsInDocument({ cover: null, content: { root: { version: 1, indent: 8 } } }), []);
  assert.deepEqual(mediaIdsInDocument(null), []);
});
