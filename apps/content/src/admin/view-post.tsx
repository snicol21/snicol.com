const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const unpublishedLabel = "Not published yet";

export function publishedSlug(doc: unknown): string | undefined {
  if (typeof doc !== "object" || doc === null) return undefined;
  if (!("_status" in doc) || doc._status !== "published") return undefined;
  if (!("slug" in doc) || typeof doc.slug !== "string" || !slugPattern.test(doc.slug)) return undefined;
  return doc.slug;
}

export function ViewPostLink({ slug }: { readonly slug: string | undefined }) {
  if (slug) {
    return (
      <a className="snicol-cms-view-post" href={`/blog/${slug}`}>
        View post
      </a>
    );
  }
  return (
    <a className="snicol-cms-view-post" role="link" aria-disabled="true" title={unpublishedLabel}>
      View post
    </a>
  );
}

export function ViewPostCell({ rowData }: { readonly rowData?: unknown }) {
  return <ViewPostLink slug={publishedSlug(rowData)} />;
}
