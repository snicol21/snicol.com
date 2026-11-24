import assert from "node:assert/strict";
import { test } from "node:test";
import { toPublishedPost } from "./published-post";

const content = {
  root: {
    type: "root",
    children: [],
    direction: "ltr",
    format: "",
    indent: 0,
    version: 1,
  },
};

test("public posts keep published documents and drop drafts", () => {
  const published = toPublishedPost({
    _status: "published",
    title: "FAKE DEMO: The quick brown fox files a post",
    slug: "fake-demo-quick-brown-fox",
    excerpt: "FAKE DEMO. This excerpt is not a real note from Spencer.",
    publishedAt: "2026-01-15T12:00:00.000Z",
    tags: ["fake-demo", 1],
    content,
    cover: { url: "/cms/api/media/file/local.png", alt: "local" },
  });
  assert.equal(published?.slug, "fake-demo-quick-brown-fox");
  assert.deepEqual(published?.tags, ["fake-demo"]);
  assert.equal(published?.cover, null);

  const httpsCover = toPublishedPost({
    _status: "published",
    title: "FAKE DEMO: Cover",
    slug: "fake-demo-cover",
    excerpt: "FAKE DEMO.",
    content,
    cover: { url: "https://example.public.blob.vercel-storage.com/cover.png", alt: "A fake cover" },
  });
  assert.deepEqual(httpsCover?.cover, {
    url: "https://example.public.blob.vercel-storage.com/cover.png",
    alt: "A fake cover",
  });

  assert.equal(
    toPublishedPost({
      _status: "draft",
      title: "FAKE DEMO DRAFT: Unsent and not public",
      slug: "fake-demo-draft-unsent",
      excerpt: "FAKE DEMO DRAFT.",
      content,
    }),
    undefined,
  );
});
