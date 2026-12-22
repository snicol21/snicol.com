const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const postsPath = "/cms/api/posts";
const postLimit = 100;

export type CommandPost = {
  readonly slug: string;
  readonly title: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function publishedPostsRequestUrl(): string {
  const url = new URL(postsPath, "https://snicol.com");
  url.searchParams.set("depth", "0");
  url.searchParams.set("draft", "false");
  url.searchParams.set("limit", String(postLimit));
  url.searchParams.set("sort", "-publishedAt");
  url.searchParams.set("where[_status][equals]", "published");
  url.searchParams.set("select[title]", "true");
  url.searchParams.set("select[slug]", "true");
  url.searchParams.set("select[_status]", "true");
  return `${url.pathname}${url.search}`;
}

function commandPost(doc: unknown): CommandPost | undefined {
  if (!isRecord(doc)) return undefined;
  if (doc._status !== "published") return undefined;
  if (typeof doc.title !== "string" || doc.title.trim().length === 0) return undefined;
  if (typeof doc.slug !== "string" || !slugPattern.test(doc.slug)) return undefined;
  return { slug: doc.slug, title: doc.title.trim() };
}

export function publishedCommandPosts(payload: unknown): readonly CommandPost[] | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.docs)) return undefined;
  const posts: CommandPost[] = [];
  for (const doc of payload.docs) {
    const post = commandPost(doc);
    if (post) posts.push(post);
  }
  return posts;
}

export async function loadPublishedCommandPosts(
  fetchImpl: typeof fetch = globalThis.fetch,
  signal?: AbortSignal,
): Promise<readonly CommandPost[]> {
  try {
    const response = await fetchImpl(publishedPostsRequestUrl(), {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      return [];
    }
    const payload: unknown = await response.json();
    return publishedCommandPosts(payload) ?? [];
  } catch {
    return [];
  }
}
