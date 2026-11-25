import { siteMetadata } from "@/site-metadata";
import { PrivatePlaceholder } from "../private-placeholder";

export const dynamic = "force-dynamic";

export const metadata = siteMetadata.sitePageMetadata("Notes", {
  description: "Private notes.",
  path: "/notes",
  robots: { index: false, follow: false },
});

export default function NotesPage() {
  return <PrivatePlaceholder copy="Notes are not here yet." path="/notes" title="Notes" />;
}
