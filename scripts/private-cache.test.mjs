import assert from "node:assert/strict";
import { test } from "node:test";
import { isPrivateCachePath, privateCacheControl } from "./private-cache.mjs";

test("notes, journal, and their APIs are private cache paths", () => {
  assert.equal(privateCacheControl, "private, no-store");
  for (const path of [
    "/notes",
    "/notes/field-note",
    "/journal",
    "/journal/morning-pages",
    "/cms/api/notes",
    "/cms/api/notes/1",
    "/cms/api/journal",
    "/cms/api/journal/1",
    "/cms/api/api-keys",
    "/cms/api/api-keys/1",
    "/cms/api/graphql",
    "/cms/api/graphql-playground",
  ]) {
    assert.equal(isPrivateCachePath(path), true, path);
  }
  for (const path of ["/blog", "/blog/big-o-notation", "/cms/api/posts", "/cms/api/media/file/cover.png", "/cms"]) {
    assert.equal(isPrivateCachePath(path), false, path);
  }
});
