import type { Metadata } from "next";
import { PostRow } from "@snicol/ui/components/post-row";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { Image } from "@/components/site-image";
import { loadLatestPosts, type LatestPost } from "@/content/latest-posts";
import { homePortraits } from "@/content/portraits";
import { feedTypes } from "@/site-metadata";
import { homeCardSpeculationRules } from "./home-card-rules";
import { HomeDirectory } from "./home-directory";

// Same window as latest-posts.ts. A publish also calls revalidatePath("/").
export const revalidate = 600;

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
    types: feedTypes,
  },
};

function LatestWriting({ posts }: { readonly posts: readonly LatestPost[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="latest-writing-title" className="latest-writing">
      <h2 id="latest-writing-title">Latest writing</h2>
      <ul className="post-list">
        {posts.map((post) => (
          <li key={post.slug}>
            <PostRow
              date={post.publishedAt}
              excerpt={post.excerpt}
              headingLevel="h3"
              readingMinutes={post.readingMinutes}
              slug={post.slug}
              title={post.title}
            />
          </li>
        ))}
      </ul>
      <a className="blog-back snicol-link" href="/blog">
        All posts
      </a>
    </section>
  );
}

export function HomeContent({
  posts,
  signedIn,
}: {
  readonly posts: readonly LatestPost[];
  readonly signedIn: boolean;
}) {
  return (
    <main className="home-content">
      <script type="speculationrules" dangerouslySetInnerHTML={{ __html: homeCardSpeculationRules }} />
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <SitePageHeader
            className="home-header"
            label="Spencer Nicol"
            leading={
              <span className="hero-avatar">
                <Image
                  alt={homePortraits.profile.alt}
                  height={48}
                  priority
                  sizes="48px"
                  src={homePortraits.profile.src}
                  width={48}
                />
              </span>
            }
            subtitle={
              <p className="lede">
                Off the clock I&apos;m a softball dad, a ballet chauffeur, and my son&apos;s
                biggest fan on the soccer sideline. I still play indoor soccer too, just
                older and a little short on wind.
              </p>
            }
            title="I build design systems and front-end platforms at Mayo Clinic Platform."
            titleId="home-title"
          />
          <aside className="font-hand home-aside">From Salt Lake City.</aside>
        </div>
        <HomeDirectory signedIn={signedIn} />
      </section>
      <LatestWriting posts={posts} />
    </main>
  );
}

export default async function Home() {
  const posts = await loadLatestPosts();
  // Cached HTML is the public directory. Private links fill in on the shell, so these cards do not move.
  return <HomeContent posts={posts} signedIn={false} />;
}
