import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { PublishedPost } from "./published-post";
import { postSocialImages, type SocialImage } from "./post-social-image";

const base = new URL("https://snicol.com");

const fallback: readonly SocialImage[] = [
  {
    url: "https://snicol.com/og-home.png",
    width: 1200,
    height: 630,
    alt: "Spencer Nicol. I build design systems and front-end platforms at Mayo Clinic Platform.",
  },
];

const cover = {
  url: "/cms/api/media/file/big-o-notation-cover.jpg",
  alt: "A fake cover",
  width: 1280,
  height: 720,
} as const;

test("a post with no cover keeps the same fallback images", () => {
  assert.equal(postSocialImages(null, fallback, base), fallback);
});

test("a post with a cover shares that cover, made absolute, with its width, height, and alt", () => {
  assert.deepEqual(postSocialImages(cover, fallback, base), [
    {
      url: "https://snicol.com/cms/api/media/file/big-o-notation-cover.jpg",
      width: 1280,
      height: 720,
      alt: "A fake cover",
    },
  ]);
});

test("a blob cover url passes through unchanged", () => {
  const url = "https://example.public.blob.vercel-storage.com/cover.png";
  const images = postSocialImages({ url, alt: "A fake cover", width: 1280, height: 720 }, fallback, base);
  assert.equal(images[0]?.url, url);
});

test("the post page shares one image list and sets og:locale once", () => {
  const page = readFileSync(new URL("./app/(site)/blog/[slug]/page.tsx", import.meta.url), "utf8");
  assert.equal((page.match(/postSocialImages\(/g) ?? []).length, 1);
  assert.equal((page.match(/images: \[\.\.\.images\]/g) ?? []).length, 2);
  assert.equal((page.match(/\blocale:/g) ?? []).length, 1);
  assert.equal(page.includes("og:locale"), false);
});

test("a cover missing alt, width, or height uses the fallback", () => {
  const incomplete = [
    { url: cover.url, width: cover.width, height: cover.height },
    { url: cover.url, alt: cover.alt, height: cover.height },
    { url: cover.url, alt: cover.alt, width: cover.width },
  ];
  for (const value of incomplete) {
    assert.equal(postSocialImages(value as unknown as PublishedPost["cover"], fallback, base), fallback);
  }
});
