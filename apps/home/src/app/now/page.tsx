import type { Metadata } from "next";
import { MediaFrame } from "@snicol/ui/components/media-frame";
import { siteRouteLabel } from "@snicol/ui/site-routes";

export const metadata: Metadata = {
  title: "What I'm building | Spencer Nicol",
  description: "A short list of what has my attention right now.",
};

const entries = [
  {
    title: "This site",
    body: `snicol.com and @snicol/ui, the design system behind it. ${siteRouteLabel("home")}, ${siteRouteLabel("work")} and ${siteRouteLabel("design")} share one theme, and any new site can pick it up by installing one package.`,
    href: "/design",
    link: "See the design system",
  },
  {
    title: "Automated Insights at Mayo Clinic Platform",
    body: "A research app that turns plain-language requests into patient cohorts. I lead a team of three engineers and own the front-end design.",
    href: "/resume",
    link: "See my resume",
  },
] as const;

export default function NowPage() {
  return (
    <main className="resume">
      <div className="resume-column">
        <header className="now-hero">
          <p className="section-label">Last updated November 15, 2026</p>
          <h1>What I&apos;m building</h1>
          <p className="lede">A short list of what has my attention right now.</p>
          <MediaFrame className="now-media" />
        </header>
        <div className="now-list">
          {entries.map((entry) => (
            <article className="now-card" key={entry.href}>
              <h2>{entry.title}</h2>
              <p>{entry.body}</p>
              <a className="snicol-link" href={entry.href}>
                {entry.link}
              </a>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
