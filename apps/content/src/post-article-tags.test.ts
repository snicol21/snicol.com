import assert from "node:assert/strict";
import { test } from "node:test";
import { postArticleTags } from "./post-article-tags";

test("article tags include a date and an author only when the post has them", () => {
  assert.deepEqual(postArticleTags({ publishedAt: "2023-03-29T00:00:00.000Z", author: "FAKE DEMO" }), {
    publishedTime: "2023-03-29T00:00:00.000Z",
    authors: ["FAKE DEMO"],
  });
  assert.deepEqual(postArticleTags({ publishedAt: "2023-03-29T00:00:00.000Z", author: null }), {
    publishedTime: "2023-03-29T00:00:00.000Z",
  });
  assert.deepEqual(postArticleTags({ publishedAt: null, author: "FAKE DEMO" }), {
    authors: ["FAKE DEMO"],
  });
  assert.deepEqual(postArticleTags({ publishedAt: null, author: null }), {});
});
