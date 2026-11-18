import { CardLink } from "@snicol/ui/components/ui/card";
import { Image } from "@/components/site-image";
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

export default function Home() {
  return (
    <main className="home-content">
      <section className="hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <div className="hero-intro">
            <Image
              alt={homePortraits.gym.alt}
              className="hero-avatar"
              height={64}
              priority
              sizes="64px"
              src={homePortraits.gym.src}
              width={64}
            />
            <div className="hero-intro-copy">
              <p className="section-label">Spencer Nicol</p>
              <h1 id="home-title">
                I build design systems and front-end platforms at Mayo Clinic Platform.
              </h1>
            </div>
          </div>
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
    </main>
  );
}
