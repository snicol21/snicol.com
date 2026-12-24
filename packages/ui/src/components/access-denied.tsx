import { PageHeaderMark } from "./page-marks";
import { SitePageHeader } from "./site-page-header";
import { crumbTrail, pageHeaderLabel, routeCrumb, type PageHeaderPath } from "../site-routes";

export function AccessDenied({ path }: { readonly path: PageHeaderPath }) {
  return (
    <main className="login-panel flex w-full flex-col">
      <div className="grid w-full max-w-xl gap-6">
        <SitePageHeader
          breadcrumb={crumbTrail(routeCrumb(path, "current"))}
          label={pageHeaderLabel(path)}
          leading={<PageHeaderMark path={path} />}
          title="Access denied"
        />
        <p className="text-base text-foreground">This page is not available for this account.</p>
      </div>
    </main>
  );
}
