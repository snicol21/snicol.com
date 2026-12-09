import { publishedPosts } from "@/posts";
import { renderRss } from "@/rss";

export const dynamic = "force-dynamic";

export async function GET() {
  const posts = await publishedPosts();
  return new Response(renderRss(posts), {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
    },
  });
}
