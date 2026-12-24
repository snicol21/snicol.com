import { requireSectionSession } from "@snicol/auth/require-session";
import { pageIcons } from "@snicol/ui/site-icons";
import { siteMetadata } from "@/site-metadata";
import { listPrivateEntries } from "@/private-entries";
import { PrivateWritingList } from "../private-writing-view";

export const dynamic = "force-dynamic";

export const metadata = {
  ...siteMetadata.sitePageMetadata("Notes", {
    description: "Private notes.",
    path: "/notes",
    robots: { index: false, follow: false },
  }),
  icons: pageIcons("notes"),
};

export default async function NotesPage() {
  await requireSectionSession("/notes", "notes");
  const entries = await listPrivateEntries("notes");
  return <PrivateWritingList collection="notes" entries={entries} />;
}
