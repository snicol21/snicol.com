import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readVerifiedSession, requireSectionSession } from "@snicol/auth/require-session";
import { pageIcons } from "@snicol/ui/site-icons";
import { PageTraversal } from "@snicol/ui/components/page-traversal";
import { listPrivateEntries, privateEntryBySlug } from "@/private-entries";
import { writingNeighbors } from "@/writing-neighbors";
import { PrivateWritingArticle } from "../../private-writing-view";

export const dynamic = "force-dynamic";

type Args = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const session = await readVerifiedSession();
  if (!session) return { icons: pageIcons("journal"), robots: { index: false, follow: false }, title: "Journal" };
  const { slug } = await params;
  const entry = await privateEntryBySlug("journal", slug);
  if (!entry) return { icons: pageIcons("journal"), robots: { index: false, follow: false }, title: "Not found" };
  const description = entry.excerpt.length > 0 ? entry.excerpt : "Private journal entry.";
  return {
    icons: pageIcons("journal"),
    description,
    robots: { index: false, follow: false },
    title: entry.title,
  };
}

export default async function JournalEntryPage({ params }: Args) {
  const { slug } = await params;
  await requireSectionSession(`/journal/${slug}`, "journal");
  const entry = await privateEntryBySlug("journal", slug);
  if (!entry) notFound();
  const neighbors = writingNeighbors(await listPrivateEntries("journal"), entry.slug);
  return (
    <PrivateWritingArticle
      after={
        <PageTraversal
          ariaLabel="Entry navigation"
          indexHref="/journal"
          indexLabel="All entries"
          next={
            neighbors.next ? { href: `/journal/${neighbors.next.slug}`, title: neighbors.next.title } : undefined
          }
          previous={
            neighbors.previous
              ? { href: `/journal/${neighbors.previous.slug}`, title: neighbors.previous.title }
              : undefined
          }
        />
      }
      collection="journal"
      entry={entry}
    />
  );
}
