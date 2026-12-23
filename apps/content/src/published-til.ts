const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type PublishedTil = {
  readonly slug: string;
  readonly title: string;
  readonly body: string;
  readonly publishedAt: string | null;
  readonly link: string | null;
  readonly linkLabel: string | null;
  readonly tags: readonly string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function toPublishedTil(doc: unknown): PublishedTil | undefined {
  if (!isRecord(doc)) return undefined;
  if (doc._status !== "published") return undefined;
  if (typeof doc.title !== "string" || doc.title.trim().length === 0) return undefined;
  if (typeof doc.slug !== "string" || !slugPattern.test(doc.slug)) return undefined;
  if (typeof doc.body !== "string" || doc.body.trim().length === 0) return undefined;
  const tags = Array.isArray(doc.tags)
    ? doc.tags.filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0)
    : [];
  const publishedAt = typeof doc.publishedAt === "string" ? doc.publishedAt : null;
  const link = typeof doc.link === "string" && doc.link.trim().length > 0 ? doc.link.trim() : null;
  const linkLabel = typeof doc.linkLabel === "string" && doc.linkLabel.trim().length > 0 ? doc.linkLabel.trim() : null;
  return {
    slug: doc.slug,
    title: doc.title,
    body: doc.body,
    publishedAt,
    link,
    linkLabel,
    tags,
  };
}
