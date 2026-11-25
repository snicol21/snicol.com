import { siteMetadata } from "@/site-metadata";
import { PrivatePlaceholder } from "../private-placeholder";

export const dynamic = "force-dynamic";

export const metadata = siteMetadata.sitePageMetadata("Journal", {
  description: "A private journal.",
  path: "/journal",
  robots: { index: false, follow: false },
});

export default function JournalPage() {
  return <PrivatePlaceholder copy="Journal is not here yet." path="/journal" title="Journal" />;
}
