import assert from "node:assert/strict";
import { test } from "node:test";
import {
  tilReadAccess,
  nowReadAccess,
  nowUpdateAccess,
  usesReadAccess,
  usesUpdateAccess,
  resumeReadAccess,
  resumeUpdateAccess,
} from "./access";
import { toPublishedTil } from "./published-til";

const admin = { id: "1", roles: ["admin"] };
const granted = {
  blog: { read: true, update: true },
  note: { read: true, update: true },
  journal: { read: false, update: false },
};
const blogKey = { kind: "api-key", scopes: ["blog"], permissions: granted };

test("Now is publicly readable and updates follow blog write access", () => {
  assert.equal(nowReadAccess(), true);
  assert.equal(nowUpdateAccess(null), false);
  assert.equal(nowUpdateAccess(admin), true);
  assert.equal(nowUpdateAccess(blogKey), true);
});

test("Uses is publicly readable and updates follow blog write access", () => {
  assert.equal(usesReadAccess(), true);
  assert.equal(usesUpdateAccess(null), false);
  assert.equal(usesUpdateAccess(admin), true);
  assert.equal(usesUpdateAccess(blogKey), true);
});

test("Resume is publicly readable and updates follow blog write access", () => {
  assert.equal(resumeReadAccess(), true);
  assert.equal(resumeUpdateAccess(null), false);
  assert.equal(resumeUpdateAccess(admin), true);
  assert.equal(resumeUpdateAccess(blogKey), true);
});

test("anonymous TIL reads see published notes only", () => {
  assert.deepEqual(tilReadAccess(null), { _status: { equals: "published" } });
  assert.equal(tilReadAccess(admin), true);
  assert.equal(tilReadAccess(blogKey), true);
});

test("published TIL mapping drops drafts and keeps tags", () => {
  assert.equal(toPublishedTil({ _status: "draft", title: "Hidden", slug: "hidden", body: "No" }), undefined);
  assert.deepEqual(
    toPublishedTil({
      _status: "published",
      title: "Cache tags",
      slug: "cache-tags",
      body: "Tag the fetch.",
      publishedAt: "2026-01-16T12:00:00.000Z",
      link: "https://snicol.com/blog",
      linkLabel: "Blog",
      tags: ["cache", ""],
    }),
    {
      slug: "cache-tags",
      title: "Cache tags",
      body: "Tag the fetch.",
      publishedAt: "2026-01-16T12:00:00.000Z",
      link: "https://snicol.com/blog",
      linkLabel: "Blog",
      tags: ["cache"],
    },
  );
});
