import type { Metadata } from "next";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { formatPublishedDate } from "@snicol/ui/format-published-date";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { siteTitle } from "@snicol/ui/site-title";
import { publishedTil } from "@/til";
import { siteMetadata } from "@/site-metadata";

export const revalidate = 3600;

const description = "Short engineering notes, links, and things I just learned.";

export const metadata: Metadata = {
  title: "Today I Learned",
  icons: pageIcons("til"),
  description,
  alternates: { canonical: "/til" },
  openGraph: {
    ...siteMetadata.openGraph,
    title: { absolute: siteTitle("Today I Learned") },
    description,
    url: new URL("/til", siteMetadata.metadataBase).href,
  },
  twitter: { ...siteMetadata.twitter, title: { absolute: siteTitle("Today I Learned") }, description },
};

function TilLink({ href, label }: { readonly href: string; readonly label: string }) {
  const external = href.startsWith("https://") || href.startsWith("http://");
  return (
    <a className="snicol-link" href={href} {...(external ? { rel: "noreferrer" } : {})}>
      {label}
    </a>
  );
}

export default async function TilPage() {
  const notes = await publishedTil();
  return (
    <main className="til">
      <SitePageHeader
        breadcrumb={crumbTrail(routeCrumb("/til", "current"))}
        label={pageHeaderLabel("/til")}
        leading={<PageHeaderMark path="/til" />}
        title="Today I Learned"
      />
      {notes.length === 0 ? (
        <p className="til-empty">No notes yet.</p>
      ) : (
        <ol className="til-list">
          {notes.map((note) => {
            const date = formatPublishedDate(note.publishedAt);
            return (
              <li key={note.slug}>
                <article className="til-card" id={note.slug}>
                  {date ? (
                    <p className="til-date">
                      <time dateTime={note.publishedAt ?? undefined}>{date}</time>
                    </p>
                  ) : null}
                  <h2>{note.title}</h2>
                  <p>{note.body}</p>
                  {note.link ? <TilLink href={note.link} label={note.linkLabel ?? note.link} /> : null}
                  {note.tags.length > 0 ? (
                    <ul className="til-tags">
                      {note.tags.map((tag) => (
                        <li key={tag}>{tag}</li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}
