import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageHeaderLabel, type PageHeaderPath } from "@snicol/ui/site-routes";

export function PrivatePlaceholder({
  copy,
  path,
  title,
}: {
  copy: string;
  path: Extract<PageHeaderPath, "/notes" | "/journal">;
  title: string;
}) {
  return (
    <main className="blog">
      <SitePageHeader label={pageHeaderLabel(path)} subtitle={<p className="blog-empty">{copy}</p>} title={title} />
    </main>
  );
}
