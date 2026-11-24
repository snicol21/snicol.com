import { cache } from "react";
import { getPayload, type Payload } from "payload";
import config from "@payload-config";
import { toPublishedPost, type PublishedPost } from "./published-post";

export { formatPublishedAt, toPublishedPost, type PublishedPost } from "./published-post";

export const getContentPayload = cache(async (): Promise<Payload> => getPayload({ config }));

async function findPublished(payload: Payload, slug?: string): Promise<PublishedPost[]> {
  const status = { _status: { equals: "published" } };
  const result = await payload.find({
    collection: "posts",
    depth: 1,
    draft: false,
    limit: slug ? 1 : 100,
    overrideAccess: true,
    sort: "-publishedAt",
    where: slug ? { and: [status, { slug: { equals: slug } }] } : status,
  });
  return result.docs.flatMap((doc) => {
    const post = toPublishedPost(doc);
    return post ? [post] : [];
  });
}

export async function publishedPosts(): Promise<PublishedPost[]> {
  return findPublished(await getContentPayload());
}

export async function publishedPostBySlug(slug: string): Promise<PublishedPost | undefined> {
  const posts = await findPublished(await getContentPayload(), slug);
  return posts[0];
}
