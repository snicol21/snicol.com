import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@snicol/ui/components/ui/badge";
import { siteMetadata } from "@/site-metadata";
import { catalogDescription } from "@/content/catalog-descriptions";
import { catalog, getCatalogEntry } from "@/content/catalog";
import { ClientDemo } from "@/components/catalog-demos/client-demo";
import { getStaticDemo } from "@/components/catalog-demos/static-demo";

export const dynamicParams = false;

export function generateStaticParams() {
  return catalog.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = getCatalogEntry(slug);
  if (!entry) return siteMetadata.sitePageMetadata("Not found");
  return siteMetadata.sitePageMetadata(entry.title, {
    description: catalogDescription(entry.slug),
    path: `/design/catalog/${entry.slug}`,
  });
}

const STATUS_LABEL = {
  stable: "Stable",
  beta: "Beta",
  experimental: "Experimental",
} as const;

export default async function CatalogEntryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = getCatalogEntry(slug);
  if (!entry) notFound();

  const staticDemo = getStaticDemo(entry.slug);

  return (
    <main className="frame">
      <div className="frame-inner">
        <Link className="back-link snicol-link" href="/">
          ← Back to catalog
        </Link>

        <section className="hero" aria-labelledby="entry-title">
          <div className="mb-3 flex items-center gap-3">
            <h1 id="entry-title" className="!mb-0">
              {entry.title}
            </h1>
            <Badge variant="outline">{STATUS_LABEL[entry.status]}</Badge>
          </div>
          <p>{entry.summary}</p>
        </section>

        {entry.serverExamples.length > 0 && (
          <section className="section" aria-labelledby="server-examples-title">
            <div className="section-heading">
              <h2 id="server-examples-title">Server examples</h2>
              <p>{entry.serverExamples.map((example) => example.description).join(" ")}</p>
            </div>
            {staticDemo}
          </section>
        )}

        {entry.clientExamples.length > 0 && (
          <section className="section" aria-labelledby="client-examples-title">
            <div className="section-heading">
              <h2 id="client-examples-title">Client examples</h2>
              <p>{entry.clientExamples.map((example) => example.description).join(" ")}</p>
            </div>
            <ClientDemo slug={entry.slug} />
          </section>
        )}

        <section className="section" aria-labelledby="entry-a11y-title">
          <div className="section-heading">
            <h2 id="entry-a11y-title">Accessibility notes</h2>
          </div>
          <ul className="a11y-list">
            {entry.a11yNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
