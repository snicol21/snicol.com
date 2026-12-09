import type { MetadataRoute } from "next";
import { timeBlogRender } from "@/blog-timing";
import { publishedPosts } from "@/posts";
import { blogSitemapLocs } from "@/rss";

export const dynamic = "force-dynamic";

export default function sitemap(): Promise<MetadataRoute.Sitemap> {
  return timeBlogRender("sitemap", async () => {
    const posts = await publishedPosts("sitemap");
    return blogSitemapLocs(posts).map((loc) => ({ url: loc }));
  });
}
