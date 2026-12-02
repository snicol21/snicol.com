import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb, siteRouteLabel } from "@snicol/ui/site-routes";
import { FramedPhoto } from "@/components/framed-photo";
import { homePortraits } from "@/content/portraits";
import { siteMetadata } from "@/site-metadata";

export const metadata = {
  ...siteMetadata.sitePageMetadata("Now", {
    description:
      "What Spencer Nicol is building now: snicol.com and its design system, @snicol/ui, plus Automated Insights, a research app at Mayo Clinic Platform.",
    path: "/now",
  }),
  icons: pageIcons("now"),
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

const nowPhotoSizes = "(min-width: 64rem) 14rem, calc((100vw - 4rem) / 2)";

export default function NowPage() {
  return (
    <main className="resume">
      <div className="now-layout">
        <SitePageHeader
          className="now-hero"
          breadcrumb={crumbTrail(routeCrumb("/now", "current"))}
          label={pageHeaderLabel("/now")}
          leading={<PageHeaderMark path="/now" />}
          subtitle={
            <>
              <p>Last updated November 15, 2026.</p>
              <p className="lede">What I&apos;m building and what has my attention right now.</p>
            </>
          }
          title="Now"
        />
        <div className="now-photos">
          <FramedPhoto photo={homePortraits.cardshow} sizes={nowPhotoSizes} />
          <FramedPhoto photo={homePortraits.pumpkin} sizes={nowPhotoSizes} />
        </div>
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
