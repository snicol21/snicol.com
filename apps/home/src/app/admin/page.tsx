import { requireSession } from "@snicol/auth/require-session";
import { CardLink } from "@snicol/ui/components/ui/card";
import { Button } from "@snicol/ui/components/ui/button";
import { siteMetadata } from "@/site-metadata";
import { adminLinks } from "./links";

export const dynamic = "force-dynamic";

export const metadata = siteMetadata.sitePageMetadata("Admin", {
  robots: { index: false, follow: false },
});

export default async function AdminPage() {
  await requireSession("/admin");
  return (
    <main className="resume">
      <div className="resume-column">
        <h1>Admin</h1>
        <p>Signed in as Spencer</p>
        <form action="/logout" method="post">
          <Button type="submit" variant="outline">
            Sign out
          </Button>
        </form>
        <ul className="portal">
          {adminLinks.map((link) => (
            <li key={link.href}>
              <CardLink className="portal-card" href={link.href}>
                <h2>{link.title}</h2>
                <p>{link.hint}</p>
              </CardLink>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
