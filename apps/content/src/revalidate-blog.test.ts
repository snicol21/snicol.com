import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { test } from "node:test";
import sharp from "sharp";
import type { Payload } from "payload";
import type { Post } from "./payload-types";

const databaseUrl = "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_blog_hooks";
const database = new URL(databaseUrl);
if (database.hostname !== "127.0.0.1" || database.port === "") {
  throw new Error("refusing non-local database");
}

process.env.DATABASE_URL = databaseUrl;
process.env.DATABASE_URL_UNPOOLED = databaseUrl;
process.env.PAYLOAD_SECRET = "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET = "ab".repeat(32);
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.REVALIDATE_SECRET;
delete process.env.HOME_ORIGIN;

const content: Post["content"] = {
  root: {
    type: "root",
    children: [
      {
        type: "paragraph",
        version: 1,
        children: [{ type: "text", text: "A public sentence.", version: 1 }],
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

type TagCall = { readonly tag: string; readonly expire: number };

test("post and media saves expire the blog tags and the loader returns the new posts", async () => {
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const { queryPublishedPosts } = await import("./posts");
  const { useBlogRevalidate } = await import("./revalidate-blog");
  const { settleRevalidateHooks } = await import("./revalidate-home");
  const calls: TagCall[] = [];
  const restore = useBlogRevalidate((tag, profile) => {
    calls.push({ tag, expire: profile.expire });
  });
  const payload = await getPayload({ config });
  await payload.db.migrate();

  const tags = () => calls.map((call) => call.tag);
  const assertProfile = () => {
    for (const call of calls) assert.equal(call.expire, 0);
  };
  const reset = () => {
    calls.length = 0;
  };
  const settle = async () => {
    await settleRevalidateHooks();
  };

  try {
    const slug = "blog-cache-row";
    await deleteSlug(payload, slug);
    await deleteSlug(payload, "blog-cache-renamed");
    await deleteSlug(payload, "blog-cache-deleted");

    reset();
    const draft = await payload.create({
      collection: "posts",
      draft: true,
      overrideAccess: true,
      data: {
        title: "Never published",
        slug,
        excerpt: "Still a draft.",
        content,
        _status: "draft",
      },
    });
    await settle();
    assert.deepEqual(tags(), []);
    assert.equal((await queryPublishedPosts(slug)).length, 0);

    reset();
    await payload.update({
      collection: "posts",
      id: draft.id,
      draft: true,
      overrideAccess: true,
      data: { title: "Still never published", _status: "draft" },
    });
    await settle();
    assert.deepEqual(tags(), []);
    assert.equal((await queryPublishedPosts(slug)).length, 0);

    reset();
    await payload.update({
      collection: "posts",
      id: draft.id,
      draft: false,
      overrideAccess: true,
      data: { _status: "published", publishedAt: "2026-04-01T12:00:00.000Z" },
    });
    await settle();
    assertProfile();
    assert.deepEqual(tags(), ["blog-posts", `blog-post:${slug}`]);
    assert.equal((await queryPublishedPosts(slug))[0]?.title, "Still never published");

    reset();
    await payload.update({
      collection: "posts",
      id: draft.id,
      draft: false,
      overrideAccess: true,
      data: { title: "Edited title", excerpt: "Edited excerpt." },
    });
    await settle();
    assertProfile();
    assert.deepEqual(tags(), ["blog-posts", `blog-post:${slug}`]);
    const edited = (await queryPublishedPosts(slug))[0];
    assert.equal(edited?.title, "Edited title");
    assert.equal(edited?.excerpt, "Edited excerpt.");

    reset();
    await payload.update({
      collection: "posts",
      id: draft.id,
      draft: false,
      overrideAccess: true,
      data: { slug: "blog-cache-renamed" },
    });
    await settle();
    assertProfile();
    assert.deepEqual(new Set(tags()), new Set(["blog-posts", `blog-post:${slug}`, "blog-post:blog-cache-renamed"]));
    assert.equal((await queryPublishedPosts(slug)).length, 0);
    assert.equal((await queryPublishedPosts("blog-cache-renamed"))[0]?.title, "Edited title");

    reset();
    await payload.update({
      collection: "posts",
      id: draft.id,
      draft: false,
      overrideAccess: true,
      data: { _status: "draft" },
    });
    await settle();
    assertProfile();
    assert.deepEqual(new Set(tags()), new Set(["blog-posts", "blog-post:blog-cache-renamed"]));
    assert.equal((await queryPublishedPosts("blog-cache-renamed")).length, 0);

    reset();
    const removed = await payload.create({
      collection: "posts",
      draft: false,
      overrideAccess: true,
      data: {
        title: "Delete me",
        slug: "blog-cache-deleted",
        excerpt: "Published, then deleted.",
        content,
        publishedAt: "2026-04-02T12:00:00.000Z",
        _status: "published",
      },
    });
    await settle();
    assert.equal((await queryPublishedPosts("blog-cache-deleted"))[0]?.title, "Delete me");
    reset();
    await payload.delete({ collection: "posts", id: removed.id, overrideAccess: true });
    await settle();
    assertProfile();
    assert.deepEqual(tags(), ["blog-posts", "blog-post:blog-cache-deleted"]);
    assert.equal((await queryPublishedPosts("blog-cache-deleted")).length, 0);

    const png = await sharp({
      create: { width: 1200, height: 675, channels: 3, background: { r: 12, g: 24, b: 36 } },
    })
      .png()
      .toBuffer();
    const coverPath = "/tmp/blog-cache-cover.png";
    writeFileSync(coverPath, png);
    reset();
    const media = await payload.create({
      collection: "media",
      overrideAccess: true,
      data: { alt: "First alt" },
      filePath: coverPath,
    });
    assertProfile();
    assert.deepEqual(tags(), ["blog-posts"]);

    reset();
    const covered = await payload.create({
      collection: "posts",
      draft: false,
      overrideAccess: true,
      data: {
        title: "Covered post",
        slug: "blog-cache-covered",
        excerpt: "Has a cover.",
        content,
        publishedAt: "2026-04-03T12:00:00.000Z",
        _status: "published",
        cover: media.id,
      },
    });
    await settle();
    assert.equal((await queryPublishedPosts("blog-cache-covered"))[0]?.cover?.alt, "First alt");

    reset();
    await payload.update({
      collection: "media",
      id: media.id,
      overrideAccess: true,
      data: { alt: "Updated alt" },
    });
    assertProfile();
    assert.deepEqual(tags(), ["blog-posts"]);
    assert.equal((await queryPublishedPosts("blog-cache-covered"))[0]?.cover?.alt, "Updated alt");

    await payload.delete({ collection: "posts", id: covered.id, overrideAccess: true });
    await settle();
    reset();
    await payload.delete({ collection: "media", id: media.id, overrideAccess: true });
    assertProfile();
    assert.deepEqual(tags(), ["blog-posts"]);
  } finally {
    restore();
  }
});

async function deleteSlug(payload: Payload, slug: string): Promise<void> {
  const existing = await payload.find({
    collection: "posts",
    depth: 0,
    draft: true,
    limit: 10,
    overrideAccess: true,
    where: { slug: { equals: slug } },
  });
  for (const doc of existing.docs) {
    await payload.delete({ collection: "posts", id: doc.id, overrideAccess: true });
  }
}
