import { requireOwnerSession } from "@snicol/auth/require-session";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { CardLink } from "@snicol/ui/components/ui/card";
import { Button } from "@snicol/ui/components/ui/button";
import { siteMetadata } from "@/site-metadata";
import { AdminPanel } from "@snicol/ui/components/admin-panel";
import { adminLinks } from "./links";

export const dynamic = "force-dynamic";

export const metadata = {
  ...siteMetadata.sitePageMetadata("Admin", {
    robots: { index: false, follow: false },
  }),
  icons: pageIcons("admin"),
};

export default async function AdminPage() {
  const session = await requireOwnerSession("/admin");
  return (
    <main className="resume admin-page">
      <SitePageHeader
        breadcrumb={crumbTrail(routeCrumb("/admin", "current"))}
        label={pageHeaderLabel("/admin")}
        leading={<PageHeaderMark path="/admin" />}
        subtitle={<p>People, section access, and sessions.</p>}
        title="Admin"
      />
      <ul className="portal admin-links">
        {adminLinks.map((link) => (
          <li key={link.href}>
            <CardLink className="portal-card" href={link.href}>
              <h2>{link.title}</h2>
              <p>{link.hint}</p>
            </CardLink>
          </li>
        ))}
      </ul>
      <AdminPanel currentUserId={session.userId} />
      <form action="/logout" method="post">
        <Button type="submit" variant="outline">
          Sign out
        </Button>
      </form>
    </main>
  );
}
