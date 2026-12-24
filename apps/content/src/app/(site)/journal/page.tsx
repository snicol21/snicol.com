import { requireSectionSession } from "@snicol/auth/require-session";
import { pageIcons } from "@snicol/ui/site-icons";
import { siteMetadata } from "@/site-metadata";
import { listPrivateEntries } from "@/private-entries";
import { PrivateWritingList } from "../private-writing-view";

export const dynamic = "force-dynamic";

export const metadata = {
  ...siteMetadata.sitePageMetadata("Journal", {
    description: "A private journal.",
    path: "/journal",
    robots: { index: false, follow: false },
  }),
  icons: pageIcons("journal"),
};

export default async function JournalPage() {
  await requireSectionSession("/journal", "journal");
  const entries = await listPrivateEntries("journal");
  return <PrivateWritingList collection="journal" entries={entries} />;
}
