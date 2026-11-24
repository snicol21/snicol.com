import assert from "node:assert/strict";
import { test } from "node:test";
import { renderBlogSitemap, renderRss, type FeedPost } from "./rss";

const post: FeedPost = {
  slug: "fake-demo-quick-brown-fox",
  title: "FAKE DEMO: A <post> & more",
  excerpt: "FAKE DEMO. Quotes \"here\".",
  publishedAt: "2026-01-15T12:00:00.000Z",
};

test("rss and the blog sitemap escape text and list published posts", () => {
  const rss = renderRss([post]);
  assert.match(rss, /<rss version="2.0">/);
  assert.match(rss, /FAKE DEMO: A &lt;post&gt; &amp; more/);
  assert.match(rss, /https:\/\/snicol.com\/blog\/fake-demo-quick-brown-fox/);
  assert.doesNotMatch(rss, /FAKE DEMO DRAFT/);
  const sitemap = renderBlogSitemap([post]);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  assert.match(sitemap, /<loc>https:\/\/snicol.com\/blog<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/snicol.com\/blog\/fake-demo-quick-brown-fox<\/loc>/);
  assert.equal(renderRss([]).includes("<item>"), false);
});
