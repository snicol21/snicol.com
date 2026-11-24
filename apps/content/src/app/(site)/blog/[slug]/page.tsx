import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RichText } from "@payloadcms/richtext-lexical/react";
import { formatPublishedAt, publishedPostBySlug } from "@/posts";

export const dynamic = "force-dynamic";

type Args = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params;
  const post = await publishedPostBySlug(slug);
  if (!post) return { title: "Not found" };
  return {
    title: post.title,
    description: post.excerpt,
  };
}

export default async function BlogPostPage({ params }: Args) {
  const { slug } = await params;
  const post = await publishedPostBySlug(slug);
  if (!post) notFound();
  const published = formatPublishedAt(post.publishedAt);
  return (
    <main className="blog">
      <article className="blog-article">
        <Link className="blog-back snicol-link" href="/blog">
          All posts
        </Link>
        <h1>{post.title}</h1>
        {published ? <p className="blog-meta">{published}</p> : null}
        {post.tags.length > 0 ? (
          <ul className="blog-tags">
            {post.tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
        ) : null}
        {post.cover ? (
          // The cover is an absolute Blob URL. The image optimizer path is not served by this app.
          // eslint-disable-next-line @next/next/no-img-element
          <img alt={post.cover.alt} className="blog-cover" src={post.cover.url} />
        ) : null}
        <div className="blog-prose">
          <RichText data={post.content} />
        </div>
      </article>
    </main>
  );
}
