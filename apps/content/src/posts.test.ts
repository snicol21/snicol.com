import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BlogCover } from "./app/(site)/blog/blog-cover";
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

test("a slug outside the public pattern never opens a cache entry", async () => {
  process.env.DATABASE_URL ??= "postgresql://payload:payload_local_test@127.0.0.1:55432/payload_blog_fresh";
  process.env.DATABASE_URL_UNPOOLED ??= process.env.DATABASE_URL;
  process.env.PAYLOAD_SECRET ??= "test-only-payload-secret-not-for-production";
  const { publishedPostBySlug, usePublishedPostCache } = await import("./posts");
  const keys: string[][] = [];
  const lines: string[] = [];
  const restore = usePublishedPostCache(async (load, key) => {
    keys.push([...key]);
    return load();
  });
  const original = console.log;
  console.log = (line?: unknown, ...rest: unknown[]) => {
    if (typeof line === "string") lines.push(line);
    else lines.push(JSON.stringify([line, ...rest]));
  };
  try {
    for (const slug of ["Bad", "bad slug", "bad%20slug", "bad_slug", "a".repeat(400)]) {
      assert.equal(await publishedPostBySlug(slug), undefined, slug);
    }
  } finally {
    console.log = original;
    restore();
  }
  assert.deepEqual(keys, []);
  assert.equal(
    lines.some((line) => line.includes("blog-cache")),
    false,
  );
});

test("public posts keep published documents and drop drafts", () => {
  const published = toPublishedPost({
    _status: "published",
    title: "FAKE DEMO: The quick brown fox files a post",
    slug: "fake-demo-quick-brown-fox",
    excerpt: "FAKE DEMO. This excerpt is not a real note from Spencer.",
    publishedAt: "2026-01-15T12:00:00.000Z",
    tags: ["fake-demo", 1],
    content,
    cover: { url: "/cms/api/media/file/local.png", alt: "local", width: 1200, height: 675 },
  });
  assert.equal(published?.slug, "fake-demo-quick-brown-fox");
  assert.deepEqual(published?.tags, ["fake-demo"]);
  assert.deepEqual(published?.cover, {
    url: "/cms/api/media/file/local.png",
    alt: "local",
    width: 1200,
    height: 675,
  });

  const httpsCover = toPublishedPost({
    _status: "published",
    title: "FAKE DEMO: Cover",
    slug: "fake-demo-cover",
    excerpt: "FAKE DEMO.",
    content,
    cover: {
      url: "https://example.public.blob.vercel-storage.com/cover.png",
      alt: "A fake cover",
      width: 800,
      height: 450,
    },
  });
  assert.deepEqual(httpsCover?.cover, {
    url: "https://example.public.blob.vercel-storage.com/cover.png",
    alt: "A fake cover",
    width: 800,
    height: 450,
  });

  const prefixed = toPublishedPost({
    _status: "published",
    title: "FAKE DEMO: Prefixed cover",
    slug: "fake-demo-prefixed-cover",
    excerpt: "FAKE DEMO.",
    content,
    cover: { url: "/api/media/file/local.png", alt: "local", width: 1200, height: 675 },
  });
  assert.equal(prefixed?.cover?.url, "/cms/api/media/file/local.png");
  assert.equal(
    toPublishedPost({
      _status: "published",
      title: "FAKE DEMO: Cover id",
      slug: "fake-demo-cover-id",
      excerpt: "FAKE DEMO.",
      content,
      cover: 1,
    })?.cover,
    null,
  );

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

test("cover urls stay on the media file path or the blob host", () => {
  const coverUrl = (url: string) =>
    toPublishedPost({
      _status: "published",
      title: "FAKE DEMO: Cover url",
      slug: "fake-demo-cover-url",
      excerpt: "FAKE DEMO.",
      content,
      cover: { url, alt: "cover", width: 1600, height: 900 },
    })?.cover;

  assert.equal(coverUrl("/cms/api/media/file/big-o-notation-cover.jpg")?.url, "/cms/api/media/file/big-o-notation-cover.jpg");
  assert.equal(
    coverUrl("https://example.public.blob.vercel-storage.com/cover.png")?.url,
    "https://example.public.blob.vercel-storage.com/cover.png",
  );
  for (const url of [
    "%2e%2e",
    ".%2E",
    "//evil.example/x.jpg",
    "https://evil.example/x.jpg",
    "/cms/api/media/file/%2e%2e/%2e%2e/users/me",
  ]) {
    assert.equal(coverUrl(url), null, url);
  }
});

test("a post with a populated cover renders an img with that src and alt", () => {
  const post = toPublishedPost({
    _status: "published",
    title: "Big O Notation",
    slug: "big-o-notation",
    excerpt: "FAKE DEMO.",
    content,
    cover: {
      url: "/cms/api/media/file/big-o-notation-cover.jpg",
      alt: "A chart comparing Big O curves",
      width: 1600,
      height: 900,
    },
  });
  assert.ok(post?.cover);
  const html = renderToStaticMarkup(createElement(BlogCover, { cover: post.cover }));
  assert.match(html, /<img\b[^>]*class="blog-cover"/);
  assert.match(html, /src="\/cms\/api\/media\/file\/big-o-notation-cover\.jpg"/);
  assert.match(html, /alt="A chart comparing Big O curves"/);
  assert.match(html, /width="1600"/);
  assert.match(html, /height="900"/);

  const page = readFileSync(new URL("./app/(site)/blog/[slug]/page.tsx", import.meta.url), "utf8");
  const contentStart = page.indexOf('id="content"');
  assert.ok(contentStart > 0);
  const region = page.slice(contentStart);
  const coverAt = region.indexOf("<BlogCover");
  const tagsAt = region.indexOf("blog-tags");
  const bodyAt = region.indexOf("<BlogBody");
  assert.ok(coverAt >= 0 && coverAt < tagsAt && coverAt < bodyAt);

  const css = readFileSync(new URL("./app/(site)/globals.css", import.meta.url), "utf8");
  assert.match(css, /\.blog-cover\s*\{[^}]*margin-bottom:\s*var\(--snicol-space-4\)/);
  assert.match(css, /\.blog-cover\s*\{[^}]*aspect-ratio:\s*16\s*\/\s*9/);
  assert.match(css, /\.blog-cover\s*\{[^}]*object-fit:\s*cover/);
  assert.match(css, /\.blog-cover\s*\{[^}]*width:\s*min\(100%,\s*40rem\)/);
});
