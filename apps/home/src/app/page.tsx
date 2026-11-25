import { PostRow } from "@snicol/ui/components/post-row";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { CardLink } from "@snicol/ui/components/ui/card";
import { Image } from "@/components/site-image";
import { loadLatestPosts, type LatestPost } from "@/content/latest-posts";
import { homePortraits } from "@/content/portraits";

type PortalCard =
  | {
      readonly href: "/portfolio";
      readonly title: "Portfolio";
      readonly hint: string;
    }
  | {
      readonly href: "/design";
      readonly title: "Design";
      readonly hint: string;
    }
  | {
      readonly href: "/now";
      readonly title: "Now";
      readonly hint: string;
    }
  | {
      readonly href: "/about";
      readonly title: "About";
      readonly hint: string;
    };

const portalCards = [
  {
    href: "/portfolio",
    title: "Portfolio",
    hint: "Six pieces, shaped around people, not process.",
  },
  {
    href: "/design",
    title: "Design",
    hint: "Tokens, type scale, motion, and component states for @snicol/ui.",
  },
  {
    href: "/now",
    title: "Now",
    hint: "A short list of what has my attention right now.",
  },
  {
    href: "/about",
    title: "About",
    hint: "Work, education, volunteering, and how to reach me.",
  },
] as const satisfies readonly PortalCard[];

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

export default async function Home() {
  const posts = await loadLatestPosts();
  return (
    <main className="home-content">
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
        <ul className="portal">
          {portalCards.map((card) => (
            <li key={card.href}>
              <CardLink className="portal-card" href={card.href}>
                <h2>{card.title}</h2>
                <p>{card.hint}</p>
              </CardLink>
            </li>
          ))}
        </ul>
      </section>
      <LatestWriting posts={posts} />
    </main>
  );
}
