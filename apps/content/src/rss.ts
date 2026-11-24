import { siteOrigin } from "@snicol/ui/site-title";

export type FeedPost = {
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  readonly publishedAt: string | null;
};

function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function blogPostUrl(slug: string): string {
  return `${siteOrigin}/blog/${encodeURIComponent(slug)}`;
}

export function blogSitemapLocs(posts: readonly FeedPost[]): string[] {
  return [`${siteOrigin}/blog`, ...posts.map((post) => blogPostUrl(post.slug))];
}

export function renderRss(posts: readonly FeedPost[]): string {
  const items = posts
    .map((post) => {
      const link = blogPostUrl(post.slug);
      const published = post.publishedAt ? `\n      <pubDate>${xmlEscape(new Date(post.publishedAt).toUTCString())}</pubDate>` : "";
      return `    <item>
      <title>${xmlEscape(post.title)}</title>
      <link>${xmlEscape(link)}</link>
      <guid>${xmlEscape(link)}</guid>${published}
      <description>${xmlEscape(post.excerpt)}</description>
    </item>`;
    })
    .join("\n");
  const body = items.length > 0 ? `\n${items}\n  ` : "";
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0">
  <channel>
    <title>snicol.com blog</title>
    <link>${siteOrigin}/blog</link>
    <description>Posts by Spencer Nicol.</description>${body}
  </channel>
</rss>
`;
}

export function renderBlogSitemap(posts: readonly FeedPost[]): string {
  const urls = blogSitemapLocs(posts)
    .map((loc) => `  <url><loc>${xmlEscape(loc)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}
