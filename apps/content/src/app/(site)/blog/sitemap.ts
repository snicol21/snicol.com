import type { MetadataRoute } from "next";
import { publishedPosts } from "@/posts";
import { blogSitemapLocs } from "@/rss";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await publishedPosts();
  return blogSitemapLocs(posts).map((loc) => ({ url: loc }));
}
