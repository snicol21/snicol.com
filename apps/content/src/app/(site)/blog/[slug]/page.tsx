import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteBackdrop } from "@snicol/ui/components/site-backdrop";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader, TitleWithMark } from "@snicol/ui/components/site-page-header";
import { crumbTrail, routeCrumb } from "@snicol/ui/site-routes";
import { pageIcons } from "@snicol/ui/site-icons";
import { formatPublishedDate } from "@snicol/ui/format-published-date";
import { postTitleTransitionName } from "@snicol/ui/post-title";
import { publishedPostBySlug } from "@/posts";
import { siteMetadata } from "@/site-metadata";
import { BlogBody } from "../blog-body";
import { BlogCover } from "../blog-cover";
import { EditPostLink } from "../edit-post-link";

export const dynamic = "force-dynamic";

type Args = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params;
  const post = await publishedPostBySlug(slug);
  if (!post) return { icons: pageIcons("blog"), title: "Not found" };
  const description = post.excerpt.length > 0 ? post.excerpt : undefined;
  const path = `/blog/${post.slug}`;
  return {
    icons: pageIcons("blog"),
    title: post.title,
    description,
    alternates: {
      canonical: path,
      types: {
        "application/rss+xml": "/blog/rss.xml",
      },
    },
    openGraph: {
      title: post.title,
      description,
      url: new URL(path, siteMetadata.metadataBase).href,
      type: "article",
      siteName: siteMetadata.openGraph.siteName,
      images: [...siteMetadata.openGraph.images],
    },
    twitter: {
      card: siteMetadata.twitter.card,
      title: post.title,
      description,
      images: [...siteMetadata.twitter.images],
    },
  };
}

export default async function BlogPostPage({ params }: Args) {
  const { slug } = await params;
  const post = await publishedPostBySlug(slug);
  if (!post) notFound();
  const published = formatPublishedDate(post.publishedAt);
  return (
    <main className="blog">
      <article className="blog-article">
        <div className="post-hero">
          <div className="post-hero-layout">
            <SitePageHeader
              breadcrumb={crumbTrail({ label: post.title }, [routeCrumb("/blog", "ancestor")])}
              scene="parent"
            />
            <div className="post-hero-copy">
              {published || post.author ? (
                <p className="blog-meta">
                  {published ? <time dateTime={post.publishedAt ?? undefined}>{published}</time> : null}
                  {post.author ? <span>{post.author}</span> : null}
                  {post.id !== null ? <EditPostLink id={post.id} /> : null}
                </p>
              ) : post.id !== null ? (
                <EditPostLink id={post.id} />
              ) : null}
              <div className="post-hero-title">
                <h1 className="post-title" style={{ viewTransitionName: postTitleTransitionName(post.slug) }}>
                  <TitleWithMark
                    title={post.title}
                    mark={
                      <span className="snicol-page-header__leading">
                        <PageHeaderMark path="/blog" />
                      </span>
                    }
                  />
                </h1>
              </div>
              {post.excerpt.length > 0 ? <p className="post-hero-summary">{post.excerpt}</p> : null}
            </div>
            <a className="post-hero-cue snicol-link" href="#content">
              <span className="post-hero-cue-label">Start reading</span>
              <svg className="post-hero-cue-arrow" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M8 3v8.5M4.25 8.25 8 12l3.75-3.75"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          </div>
          <SiteBackdrop place="divider" />
        </div>
        <div className="blog-prose blog-body" id="content" tabIndex={-1}>
          {post.cover ? <BlogCover cover={post.cover} /> : null}
          {post.tags.length > 0 ? (
            <ul className="blog-tags">
              {post.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          ) : null}
          <BlogBody content={post.content} />
        </div>
      </article>
    </main>
  );
}
