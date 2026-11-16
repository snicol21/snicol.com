import { requireSession } from "@snicol/auth/require-session";
import { Button } from "@snicol/ui/components/ui/button";
import { sitePageMetadata } from "@snicol/ui/site-title";

export const dynamic = "force-dynamic";

export const metadata = sitePageMetadata("Admin", {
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
      </div>
    </main>
  );
}
