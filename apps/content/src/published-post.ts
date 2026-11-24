import type { Post } from "./payload-types";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type PublishedPost = {
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  readonly publishedAt: string | null;
  readonly author: string | null;
  readonly tags: readonly string[];
  readonly cover: { readonly url: string; readonly alt: string } | null;
  readonly content: Post["content"];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isEditorState(value: unknown): value is Post["content"] {
  if (!isRecord(value) || !isRecord(value.root)) return false;
  const { root } = value;
  if (root.type !== "root" || !Array.isArray(root.children)) return false;
  if (root.direction !== "ltr" && root.direction !== "rtl" && root.direction !== null) return false;
  if (typeof root.format !== "string" || typeof root.indent !== "number" || typeof root.version !== "number") {
    return false;
  }
  return true;
}

function coverFrom(value: unknown): PublishedPost["cover"] {
  if (!isRecord(value)) return null;
  if (typeof value.url !== "string" || !value.url.startsWith("https://")) return null;
  if (typeof value.alt !== "string" || value.alt.length === 0) return null;
  return { url: value.url, alt: value.alt };
}

export function toPublishedPost(doc: unknown): PublishedPost | undefined {
  if (!isRecord(doc)) return undefined;
  if (doc._status !== "published") return undefined;
  if (typeof doc.title !== "string" || typeof doc.slug !== "string" || typeof doc.excerpt !== "string") return undefined;
  if (!slugPattern.test(doc.slug) || !isEditorState(doc.content)) return undefined;
  const tags = Array.isArray(doc.tags)
    ? doc.tags.filter((tag): tag is string => typeof tag === "string" && tag.length > 0)
    : [];
  const publishedAt = typeof doc.publishedAt === "string" ? doc.publishedAt : null;
  const author = typeof doc.author === "string" && doc.author.length > 0 ? doc.author : null;
  return {
    slug: doc.slug,
    title: doc.title,
    excerpt: doc.excerpt,
    publishedAt,
    author,
    tags,
    cover: coverFrom(doc.cover),
    content: doc.content,
  };
}

export function formatPublishedAt(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(date);
}
