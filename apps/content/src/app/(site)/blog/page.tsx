import { formatPublishedAt, publishedPosts } from "@/posts";

export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const posts = await publishedPosts();
  return (
    <main className="blog">
      <h1>Blog</h1>
      {posts.length === 0 ? (
        <p className="blog-empty">No posts yet.</p>
      ) : (
        <ul className="blog-list">
          {posts.map((post) => {
            const published = formatPublishedAt(post.publishedAt);
            return (
              <li key={post.slug}>
                <a className="blog-entry" href={`/blog/${post.slug}`}>
                  {published ? (
                    <time className="blog-date" dateTime={post.publishedAt ?? undefined}>
                      {published}
                    </time>
                  ) : (
                    <span className="blog-date" />
                  )}
                  <h2>{post.title}</h2>
                  <p className="blog-excerpt">{post.excerpt}</p>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
