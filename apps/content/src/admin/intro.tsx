import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";

/* These anchors are full-page loads onto routes Payload does not own. */
/* eslint-disable @next/next/no-html-link-for-pages */

export function CmsIntro() {
  return (
    <>
      <SitePageHeader
        breadcrumb={crumbTrail(routeCrumb("/cms", "current"))}
        label={pageHeaderLabel("/cms")}
        leading={<PageHeaderMark path="/cms" />}
        subtitle={
          <p className="snicol-cms-intro">
            Write posts, notes, and journal entries here. Published posts appear on <a href="/blog">the Blog</a>. Notes and journal stay private. Create and revoke API keys in <a href="/cms/collections/api-keys">API keys</a>.
          </p>
        }
        title="CMS"
      />
    </>
  );
}
