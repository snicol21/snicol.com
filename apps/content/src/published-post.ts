import type { Post } from "./payload-types";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type PublishedPost = {
  readonly id: number | null;
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  readonly publishedAt: string | null;
  readonly author: string | null;
  readonly tags: readonly string[];
  readonly cover: {
    readonly url: string;
    readonly alt: string;
    readonly width: number;
    readonly height: number;
  } | null;
  readonly content: Post["content"];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isEditorState(value: unknown): value is Post["content"] {
  if (!isRecord(value) || !isRecord(value.root)) return false;
  const { root } = value;
  if (root.type !== "root" || !Array.isArray(root.children)) return false;
  if (root.direction !== "ltr" && root.direction !== "rtl" && root.direction !== null) return false;
  if (typeof root.format !== "string" || typeof root.indent !== "number" || typeof root.version !== "number") {
    return false;
  }
  return true;
}

function positiveSize(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  return value;
}

const mediaFilePath = /^\/(?:cms\/)?api\/media\/file\/[A-Za-z0-9][A-Za-z0-9._-]*$/;

function coverUrl(value: string): string | undefined {
  if (value.startsWith("https://")) {
    try {
      if (new URL(value).hostname.endsWith(".public.blob.vercel-storage.com")) return value;
    } catch {
      return undefined;
    }
    return undefined;
  }
  if (!mediaFilePath.test(value)) return undefined;
  if (value.startsWith("/cms/")) return value;
  return `/cms${value}`;
}

export function coverFrom(value: unknown): PublishedPost["cover"] {
  if (!isRecord(value)) return null;
  if (typeof value.url !== "string" || typeof value.alt !== "string" || value.alt.length === 0) return null;
  const url = coverUrl(value.url);
  const width = positiveSize(value.width);
  const height = positiveSize(value.height);
  if (!url || width === undefined || height === undefined) return null;
  return { url, alt: value.alt, width, height };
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
  const id = typeof doc.id === "number" && Number.isInteger(doc.id) ? doc.id : null;
  return {
    id,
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
