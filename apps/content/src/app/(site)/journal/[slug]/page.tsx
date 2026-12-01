import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readVerifiedSession, requireVerifiedSession } from "@snicol/auth/require-session";
import { privateEntryBySlug } from "@/private-entries";
import { PrivateWritingArticle } from "../../private-writing-view";

export const dynamic = "force-dynamic";

type Args = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const session = await readVerifiedSession();
  if (!session) return { robots: { index: false, follow: false }, title: "Journal" };
  const { slug } = await params;
  const entry = await privateEntryBySlug("journal", slug);
  if (!entry) return { robots: { index: false, follow: false }, title: "Not found" };
  const description = entry.excerpt.length > 0 ? entry.excerpt : "Private journal entry.";
  return {
    description,
    robots: { index: false, follow: false },
    title: entry.title,
  };
}

export default async function JournalEntryPage({ params }: Args) {
  const { slug } = await params;
  await requireVerifiedSession(`/journal/${slug}`);
  const entry = await privateEntryBySlug("journal", slug);
  if (!entry) notFound();
  return <PrivateWritingArticle collection="journal" entry={entry} />;
}
