import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SiteBackdrop } from "@snicol/ui/components/site-backdrop";
import { SitePageHeader, TitleWithMark } from "@snicol/ui/components/site-page-header";
import { formatPublishedDate } from "@snicol/ui/format-published-date";
import { PostRow } from "@snicol/ui/components/post-row";
import { postTitleTransitionName } from "@snicol/ui/post-title";
import { readingMinutes } from "@snicol/ui/reading-time";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { privateCollectionCopy, type PrivateCollection, type PrivateEntry } from "@/private-entry";
import { BlogBody } from "./blog/blog-body";
import { BlogCover } from "./blog/blog-cover";

function EditEntryLink({ collection, id }: { readonly collection: PrivateCollection; readonly id: number }) {
  return (
    <a className="blog-edit" href={`/cms/collections/${collection}/${id}`}>
      <svg className="blog-edit-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M11.2 2.4 13.6 4.8 5.2 13.2 2.2 13.8 2.8 10.8 11.2 2.4Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M9.6 4 12 6.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      Edit
    </a>
  );
}

export function PrivateWritingList({
  collection,
  entries,
}: {
  readonly collection: PrivateCollection;
  readonly entries: readonly PrivateEntry[];
}) {
  const copy = privateCollectionCopy(collection);
  return (
    <main className="blog">
      <SitePageHeader
        breadcrumb={crumbTrail(routeCrumb(copy.path, "current"))}
        label={pageHeaderLabel(copy.path)}
        leading={<PageHeaderMark path={copy.path} />}
        title={copy.title}
      />
      {entries.length === 0 ? (
        <p className="blog-empty">{copy.empty}</p>
      ) : (
        <ul className="post-list">
          {entries.map((entry) => (
            <li key={entry.slug}>
              <PostRow
                cue={copy.cue}
                date={entry.updatedAt}
                excerpt={entry.excerpt}
                headingLevel="h2"
                href={`${copy.path}/${entry.slug}`}
                readingMinutes={readingMinutes(entry.content)}
                slug={entry.slug}
                title={entry.title}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export function PrivateWritingArticle({
  collection,
  entry,
}: {
  readonly collection: PrivateCollection;
  readonly entry: PrivateEntry;
}) {
  const copy = privateCollectionCopy(collection);
  const updated = formatPublishedDate(entry.updatedAt);
  return (
    <main className="blog">
      <article className="blog-article">
        <div className="post-hero">
          <div className="post-hero-layout">
            <SitePageHeader
              breadcrumb={crumbTrail({ label: entry.title }, [routeCrumb(copy.path, "ancestor")])}
              scene="parent"
            />
            <div className="post-hero-copy">
              <p className="blog-meta">
                {updated ? <time dateTime={entry.updatedAt}>{updated}</time> : null}
                <EditEntryLink collection={collection} id={entry.id} />
              </p>
              <div className="post-hero-title">
                <h1 className="post-title" style={{ viewTransitionName: postTitleTransitionName(entry.slug) }}>
                  <TitleWithMark
                    title={entry.title}
                    mark={
                      <span className="snicol-page-header__leading">
                        <PageHeaderMark path={copy.path} />
                      </span>
                    }
                  />
                </h1>
              </div>
              {entry.excerpt.length > 0 ? <p className="post-hero-summary">{entry.excerpt}</p> : null}
            </div>
            <a className="post-hero-cue snicol-link" href="#content">
              <span className="post-hero-cue-label">Start reading</span>
              <svg className="post-hero-cue-arrow" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M8 3v8.5M4.25 8.25 8 12l3.75-3.75"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          </div>
          <SiteBackdrop place="divider" />
        </div>
        <div className="blog-prose blog-body" id="content" tabIndex={-1}>
          {entry.cover ? <BlogCover cover={entry.cover} /> : null}
          <BlogBody content={entry.content} />
        </div>
      </article>
    </main>
  );
}
