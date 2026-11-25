const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const unpublishedLabel = "Not published yet";

type PostReader = {
  findByID: (args: {
    collection: "posts";
    depth: 0;
    draft: false;
    id: number | string;
    overrideAccess: true;
  }) => Promise<unknown>;
};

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

export async function ViewPostControl({
  id,
  payload,
}: {
  readonly id?: number | string | null;
  readonly payload?: PostReader;
}) {
  let slug: string | undefined;
  if (id !== undefined && id !== null && payload) {
    try {
      const doc = await payload.findByID({
        collection: "posts",
        depth: 0,
        draft: false,
        id,
        overrideAccess: true,
      });
      slug = publishedSlug(doc);
    } catch {
      slug = undefined;
    }
  }
  return <ViewPostLink slug={slug} />;
}
