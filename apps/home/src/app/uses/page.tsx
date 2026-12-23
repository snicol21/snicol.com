import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { Card } from "@snicol/ui/components/ui/card";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { loadUsesPage, type UsesPageContent } from "@/content/uses-page";
import { siteMetadata } from "@/site-metadata";

export const revalidate = 600;

export const metadata = {
  ...siteMetadata.sitePageMetadata("Uses", {
    description: "The software, stack, and workflow Spencer Nicol uses to build snicol.com.",
    path: "/uses",
  }),
  icons: pageIcons("uses"),
};

function itemHrefIsExternal(href: string): boolean {
  return href.startsWith("https://") || href.startsWith("http://");
}

export function UsesView({ page }: { readonly page: UsesPageContent }) {
  return (
    <main className="uses-page">
      <div className="uses-layout">
        <SitePageHeader
          className="now-hero"
          breadcrumb={crumbTrail(routeCrumb("/uses", "current"))}
          label={pageHeaderLabel("/uses")}
          leading={<PageHeaderMark path="/uses" />}
          subtitle={
            <>
              <p>{page.updatedLine}</p>
              <p className="lede">{page.lede}</p>
            </>
          }
          title="Uses"
        />
        {page.groups.map((group) => (
          <section className="uses-group" key={group.title}>
            <h2 className="section-label">{group.title}</h2>
            <div className="now-list">
              {group.items.map((item) => (
                <Card className="now-card" key={`${group.title}-${item.name}`}>
                  <h3>{item.name}</h3>
                  <p>{item.description}</p>
                  {item.href ? (
                    <a
                      className="snicol-link"
                      href={item.href}
                      rel={itemHrefIsExternal(item.href) ? "noreferrer" : undefined}
                    >
                      {item.href}
                    </a>
                  ) : null}
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

export default async function UsesPage() {
  const page = await loadUsesPage();
  return <UsesView page={page} />;
}
