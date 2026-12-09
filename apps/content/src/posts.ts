import { cache } from "react";
import { getPayload, type Payload } from "payload";
import config from "@payload-config";
import { logBlogTiming, type BlogTimingRoute } from "./blog-timing";
import { toPublishedPost, type PublishedPost } from "./published-post";

export { toPublishedPost, type PublishedPost } from "./published-post";

export const getContentPayload = cache(async (): Promise<Payload> => getPayload({ config }));

async function findPublished(route: BlogTimingRoute, payload: Payload, slug?: string): Promise<PublishedPost[]> {
  const status = { _status: { equals: "published" } };
  const findStarted = performance.now();
  let result: Awaited<ReturnType<Payload["find"]>>;
  try {
    result = await payload.find({
      collection: "posts",
      depth: 1,
      draft: false,
      limit: slug ? 1 : 100,
      overrideAccess: true,
      sort: "-publishedAt",
      where: slug ? { and: [status, { slug: { equals: slug } }] } : status,
    });
  } finally {
    logBlogTiming(route, "find", performance.now() - findStarted);
  }
  const mapStarted = performance.now();
  try {
    return result.docs.flatMap((doc) => {
      const post = toPublishedPost(doc);
      return post ? [post] : [];
    });
  } finally {
    logBlogTiming(route, "map", performance.now() - mapStarted);
  }
}

async function loadPublished(route: BlogTimingRoute, slug?: string): Promise<PublishedPost[]> {
  const payloadStarted = performance.now();
  const payload = await getContentPayload();
  logBlogTiming(route, "payload", performance.now() - payloadStarted);
  return findPublished(route, payload, slug);
}

export async function publishedPosts(route: BlogTimingRoute): Promise<PublishedPost[]> {
  return loadPublished(route);
}

export async function publishedPostBySlug(route: BlogTimingRoute, slug: string): Promise<PublishedPost | undefined> {
  const posts = await loadPublished(route, slug);
  return posts[0];
}
