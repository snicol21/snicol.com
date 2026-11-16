import type { Metadata } from "next";
import { requireSession } from "@snicol/auth/require-session";
import { Button } from "@snicol/ui/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin | Spencer Nicol",
  robots: { index: false, follow: false },
};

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
