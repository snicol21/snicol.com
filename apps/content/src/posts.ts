import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getPayload, type Payload } from "payload";
import config from "@payload-config";
import { toPublishedPost, type PublishedPost } from "./published-post";

export { toPublishedPost, type PublishedPost } from "./published-post";

export const getContentPayload = cache(async (): Promise<Payload> => getPayload({ config }));

const blogPostsKey = ["blog-posts", "v1"] as const;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const maxSlugLength = 200;

export function isPublicSlug(slug: string): boolean {
  return slug.length <= maxSlugLength && slugPattern.test(slug);
}

function postKey(slug: string): string[] {
  return ["blog-post", "v1", slug];
}

function logMiss(key: readonly string[]): void {
  console.log(JSON.stringify({ source: "blog-cache", event: "miss", key }));
}

export async function queryPublishedPosts(slug?: string): Promise<PublishedPost[]> {
  const payload = await getContentPayload();
  const status = { _status: { equals: "published" } };
  const result = await payload.find({
    collection: "posts",
    depth: 1,
    draft: false,
    limit: slug === undefined ? 100 : 1,
    overrideAccess: true,
    sort: "-publishedAt",
    where: slug === undefined ? status : { and: [status, { slug: { equals: slug } }] },
  });
  return result.docs.flatMap((doc) => {
    const post = toPublishedPost(doc);
    return post ? [post] : [];
  });
}

type CachedLoad = <T>(
  load: () => Promise<T>,
  key: readonly string[],
  options: { readonly revalidate: number; readonly tags: readonly string[] },
) => Promise<T>;

function cachePublished<T>(
  load: () => Promise<T>,
  key: readonly string[],
  options: { readonly revalidate: number; readonly tags: readonly string[] },
): Promise<T> {
  return unstable_cache(load, [...key], { revalidate: options.revalidate, tags: [...options.tags] })();
}

let readCached: CachedLoad = cachePublished;

export function usePublishedPostCache(next: CachedLoad): () => void {
  const previous = readCached;
  readCached = next;
  return () => {
    readCached = previous;
  };
}

const cachedPosts = () =>
  readCached(
    async () => {
      logMiss(blogPostsKey);
      return queryPublishedPosts();
    },
    blogPostsKey,
    { revalidate: 3600, tags: ["blog-posts"] },
  );

function cachedPost(slug: string): Promise<PublishedPost[]> {
  const key = postKey(slug);
  return readCached(
    async () => {
      logMiss(key);
      return queryPublishedPosts(slug);
    },
    key,
    { revalidate: 3600, tags: ["blog-posts", `blog-post:${slug}`] },
  );
}

export const publishedPosts = cache(async (): Promise<PublishedPost[]> => cachedPosts());

export const publishedPostBySlug = cache(async (slug: string): Promise<PublishedPost | undefined> => {
  if (!isPublicSlug(slug)) return undefined;
  const posts = await cachedPost(slug);
  return posts[0];
});
