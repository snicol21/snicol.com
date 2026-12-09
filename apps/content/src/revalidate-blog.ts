import { revalidateTag } from "next/cache";
import type { CollectionBeforeChangeHook } from "payload";

const slugBeforeKey = "snicolSlugBefore";
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type PostStatus = "draft" | "published";

type ExpireTag = (tag: string, profile: { readonly expire: 0 }) => void;

type LiveStatus = (id: number) => Promise<PostStatus | undefined>;

const expireProfile = { expire: 0 } as const;

function defaultExpire(tag: string, profile: { readonly expire: 0 }): void {
  revalidateTag(tag, profile);
}

let expireTag: ExpireTag = defaultExpire;

export function useBlogRevalidate(next: ExpireTag): () => void {
  const previous = expireTag;
  expireTag = next;
  return () => {
    expireTag = previous;
  };
}

export function revalidateBlogTags(slug?: string): void {
  try {
    expireTag("blog-posts", expireProfile);
    if (slug !== undefined) expireTag(`blog-post:${slug}`, expireProfile);
  } catch {
    // Seed scripts and unit tests run outside a Next request.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function statusOf(doc: unknown): PostStatus | undefined {
  if (!isRecord(doc)) return undefined;
  const status = doc._status;
  if (status === "draft" || status === "published") return status;
  return undefined;
}

function idOf(doc: unknown): number | undefined {
  if (!isRecord(doc)) return undefined;
  const { id } = doc;
  if (typeof id !== "number" || !Number.isInteger(id)) return undefined;
  return id;
}

function slugOf(doc: unknown): string | undefined {
  if (!isRecord(doc)) return undefined;
  const { slug } = doc;
  if (typeof slug !== "string" || !slugPattern.test(slug)) return undefined;
  return slug;
}

function slugMap(context: { [key: string]: unknown }): Map<number, string> {
  const existing = context[slugBeforeKey];
  if (existing instanceof Map) return existing;
  const created = new Map<number, string>();
  context[slugBeforeKey] = created;
  return created;
}

export function previousBlogSlug(context: { readonly [key: string]: unknown }, id: number | undefined): string | undefined {
  if (id === undefined) return undefined;
  const remembered = context[slugBeforeKey];
  if (!(remembered instanceof Map)) return undefined;
  const slug = remembered.get(id);
  return typeof slug === "string" ? slug : undefined;
}

export const rememberBlogSlugBeforeChange: CollectionBeforeChangeHook = ({ originalDoc, req }) => {
  const id = idOf(originalDoc);
  const slug = slugOf(originalDoc);
  if (id === undefined || slug === undefined) return;
  slugMap(req.context).set(id, slug);
};

function uniqueSlugs(slugs: readonly (string | undefined)[]): string[] {
  const seen = new Set<string>();
  for (const slug of slugs) {
    if (slug !== undefined) seen.add(slug);
  }
  return [...seen];
}

export async function revalidateChangedPost(args: {
  readonly doc: unknown;
  readonly publishedBefore: boolean;
  readonly previousSlug: string | undefined;
  readonly findLiveStatus: LiveStatus;
}): Promise<void> {
  const next = statusOf(args.doc);
  let expire = false;
  if (next === "published") expire = true;
  else if (args.publishedBefore) {
    const id = idOf(args.doc);
    if (id !== undefined && (await args.findLiveStatus(id)) === "draft") expire = true;
  }
  if (!expire) return;
  const slugs = uniqueSlugs([slugOf(args.doc), args.previousSlug]);
  if (slugs.length === 0) {
    revalidateBlogTags();
    return;
  }
  for (const slug of slugs) revalidateBlogTags(slug);
}

export async function revalidateDeletedPost(doc: unknown): Promise<void> {
  if (statusOf(doc) !== "published") return;
  const slug = slugOf(doc);
  if (slug === undefined) revalidateBlogTags();
  else revalidateBlogTags(slug);
}
