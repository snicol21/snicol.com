import assert from "node:assert/strict";
import { test } from "node:test";
import { GET as graphqlGet, POST as graphqlPost } from "./app/(payload)/cms/api/graphql/route";
import { GET as playgroundGet } from "./app/(payload)/cms/api/graphql-playground/route";
import { marksPrivateApi, privateCacheControl } from "./private-api";

test("graphql stays forbidden and uncached for a signed-out caller", async () => {
  for (const response of [await graphqlGet(), await graphqlPost(), await playgroundGet()]) {
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("cache-control"), privateCacheControl);
    assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/);
  }
});

test("private API responses are the notes, journal, and graphql routes, plus denied media reads", () => {
  assert.equal(marksPrivateApi({ cookie: null, slug: ["notes"], status: 403 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["journal", "1"], status: 200 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["graphql"], status: 403 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["posts"], status: 200 }), false);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["posts"], status: 401 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["posts"], status: 403 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["api-keys"], status: 200 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["media"], status: 403 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["media"], status: 401 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["media"], status: 200 }), false);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["media", "4"], status: 403 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["media", "4"], status: 401 }), true);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["media", "4"], status: 200 }), false);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["media", "file", "cover.png"], status: 200 }), false);
  assert.equal(marksPrivateApi({ cookie: null, slug: ["media", "file", "cover.png"], status: 403 }), true);
  assert.equal(
    marksPrivateApi({ cookie: "snicol_session=abc", slug: ["media", "file", "note.png"], status: 200 }),
    true,
  );
});
