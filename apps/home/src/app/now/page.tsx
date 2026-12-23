import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { FramedPhoto } from "@/components/framed-photo";
import { loadNowPage, type NowPageContent } from "@/content/now-page";
import { homePortraits } from "@/content/portraits";
import { siteMetadata } from "@/site-metadata";

export const revalidate = 600;

const nowPhotoSizes = "(min-width: 64rem) 14rem, calc((100vw - 4rem) / 2)";

export const metadata = {
  ...siteMetadata.sitePageMetadata("Now", {
    description:
      "What Spencer Nicol is building now: snicol.com and its design system, @snicol/ui, plus Automated Insights, a research app at Mayo Clinic Platform.",
    path: "/now",
  }),
  icons: pageIcons("now"),
};

export function NowView({ page }: { readonly page: NowPageContent }) {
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
              <p>{page.updatedLine}</p>
              <p className="lede">{page.lede}</p>
            </>
          }
          title="Now"
        />
        <div className="now-photos">
          <FramedPhoto photo={homePortraits.cardshow} sizes={nowPhotoSizes} />
          <FramedPhoto photo={homePortraits.pumpkin} sizes={nowPhotoSizes} />
        </div>
        <div className="now-list">
          {page.items.map((entry) => (
            <article className="now-card" key={`${entry.title}-${entry.href ?? ""}`}>
              {entry.category ? <p className="section-label now-category">{entry.category}</p> : null}
              <h2>{entry.title}</h2>
              <p>{entry.body}</p>
              {entry.href && entry.linkLabel ? (
                <a className="snicol-link" href={entry.href}>
                  {entry.linkLabel}
                </a>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}

export default async function NowPage() {
  const page = await loadNowPage();
  return <NowView page={page} />;
}
