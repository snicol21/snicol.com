import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readVerifiedSession, requireSectionSession } from "@snicol/auth/require-session";
import { pageIcons } from "@snicol/ui/site-icons";
import { privateEntryBySlug } from "@/private-entries";
import { PrivateWritingArticle } from "../../private-writing-view";

export const dynamic = "force-dynamic";

type Args = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const session = await readVerifiedSession();
  if (!session) return { icons: pageIcons("notes"), robots: { index: false, follow: false }, title: "Notes" };
  const { slug } = await params;
  const entry = await privateEntryBySlug("notes", slug);
  if (!entry) return { icons: pageIcons("notes"), robots: { index: false, follow: false }, title: "Not found" };
  const description = entry.excerpt.length > 0 ? entry.excerpt : "Private note.";
  return {
    icons: pageIcons("notes"),
    description,
    robots: { index: false, follow: false },
    title: entry.title,
  };
}

export default async function NotePage({ params }: Args) {
  const { slug } = await params;
  await requireSectionSession(`/notes/${slug}`, "notes");
  const entry = await privateEntryBySlug("notes", slug);
  if (!entry) notFound();
  return <PrivateWritingArticle collection="notes" entry={entry} />;
}
