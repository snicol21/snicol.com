import type { Metadata } from "next";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { PostRow } from "@snicol/ui/components/post-row";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { readingMinutes } from "@snicol/ui/reading-time";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { siteTitle } from "@snicol/ui/site-title";
import { timeBlogRender } from "@/blog-timing";
import { publishedPosts } from "@/posts";
import { siteMetadata } from "@/site-metadata";

export const dynamic = "force-dynamic";

const description =
  "Posts by Spencer Nicol, who builds design systems and front-end platforms at Mayo Clinic Platform.";

export const metadata: Metadata = {
  icons: pageIcons("blog"),
  description,
  alternates: {
    canonical: "/blog",
    types: {
      "application/rss+xml": "/blog/rss.xml",
    },
  },
  openGraph: {
    ...siteMetadata.openGraph,
    title: { absolute: siteTitle("Blog") },
    description,
    url: new URL("/blog", siteMetadata.metadataBase).href,
  },
  twitter: { ...siteMetadata.twitter, title: { absolute: siteTitle("Blog") }, description },
};

export default function BlogPage() {
  return timeBlogRender(
    "blog",
    async () => {
      const posts = await publishedPosts("blog");
      return (
        <main className="blog">
          <SitePageHeader
            breadcrumb={crumbTrail(routeCrumb("/blog", "current"))}
            label={pageHeaderLabel("/blog")}
            leading={<PageHeaderMark path="/blog" />}
            title="Blog"
          />
          {posts.length === 0 ? (
            <p className="blog-empty">No posts yet.</p>
          ) : (
            <ul className="post-list">
              {posts.map((post) => (
                <li key={post.slug}>
                  <PostRow
                    date={post.publishedAt}
                    excerpt={post.excerpt}
                    headingLevel="h2"
                    readingMinutes={readingMinutes(post.content)}
                    slug={post.slug}
                    title={post.title}
                  />
                </li>
              ))}
            </ul>
          )}
        </main>
      );
    },
    "blog",
  );
}
