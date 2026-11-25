import { SitePageHeader } from "@snicol/ui/components/site-page-header";

export function PrivatePlaceholder({ title, copy }: { title: string; copy: string }) {
  return (
    <main className="blog">
      <SitePageHeader label={title} subtitle={<p className="blog-empty">{copy}</p>} title={title} />
    </main>
  );
}
