import { CardLink } from "@snicol/ui/components/ui/card";
import { formatPublishedDate } from "@snicol/ui/format-published-date";
import { postTitleTransitionName } from "@snicol/ui/post-title";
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
  const rows = posts.flatMap((post) => {
    const published = formatPublishedDate(post.publishedAt);
    return published === null ? [] : [{ post, published }];
  });
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="latest-writing-title" className="latest-writing">
      <h2 id="latest-writing-title">Latest writing</h2>
      <ul className="latest-writing-list">
        {rows.map(({ post, published }) => (
          <li key={post.slug}>
            <a className="latest-writing-row" href={`/blog/${post.slug}`}>
              <time aria-hidden="true" className="latest-writing-date" dateTime={post.publishedAt}>
                {published}
              </time>
              <span className="post-title" style={{ viewTransitionName: postTitleTransitionName(post.slug) }}>
                {post.title}
              </span>
            </a>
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
          <div className="hero-eyebrow">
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
            <p className="section-label">Spencer Nicol</p>
          </div>
          <h1 id="home-title">
            I build design systems and front-end platforms at Mayo Clinic Platform.
          </h1>
          <p className="lede">
            Off the clock I&apos;m a softball dad, a ballet chauffeur, and my son&apos;s
            biggest fan on the soccer sideline. I still play indoor soccer too, just
            older and a little short on wind.
          </p>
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
