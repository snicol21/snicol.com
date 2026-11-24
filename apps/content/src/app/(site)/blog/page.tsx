import { formatPublishedAt, publishedPosts } from "@/posts";

export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const posts = await publishedPosts();
  return (
    <main className="blog">
      <header className="blog-header">
        <h1>Blog</h1>
        <p className="blog-lede">Posts from the work.</p>
      </header>
      {posts.length === 0 ? (
        <section className="blog-empty">
          <p className="section-label">Empty</p>
          <h2>Nothing published yet</h2>
          <p>When a post is published, it will show up here.</p>
        </section>
      ) : (
        <ul className="blog-list">
          {posts.map((post) => {
            const published = formatPublishedAt(post.publishedAt);
            return (
              <li key={post.slug}>
                <a className="blog-card" href={`/blog/${post.slug}`}>
                  <h2>{post.title}</h2>
                  {published ? <p className="blog-meta">{published}</p> : null}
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
