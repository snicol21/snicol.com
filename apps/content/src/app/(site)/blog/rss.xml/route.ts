import { timeBlogRender } from "@/blog-timing";
import { publishedPosts } from "@/posts";
import { renderRss } from "@/rss";

export const dynamic = "force-dynamic";

export function GET() {
  return timeBlogRender("rss", async () => {
    const posts = await publishedPosts("rss");
    return new Response(renderRss(posts), {
      headers: {
        "content-type": "application/rss+xml; charset=utf-8",
      },
    });
  });
}
