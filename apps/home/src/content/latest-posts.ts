import { formatPublishedDate } from "@snicol/ui/format-published-date";
import { readingMinutes } from "@snicol/ui/reading-time";
import { siteOrigin } from "@snicol/ui/site-title";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const timeoutMs = 2000;
const revalidateSeconds = 600;
const limit = 3;

export const latestWritingTag = "latest-writing";

export type LatestPost = {
  readonly slug: string;
  readonly title: string;
  readonly publishedAt: string;
  readonly excerpt: string;
  readonly readingMinutes: number | undefined;
};

type LoadLatestPostsOptions = {
  readonly fetchImpl?: typeof fetch;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function publishedPostsUrl(): string {
  const url = new URL("/cms/api/posts", siteOrigin);
  url.searchParams.set("depth", "0");
  url.searchParams.set("draft", "false");
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("sort", "-publishedAt");
  url.searchParams.set("where[_status][equals]", "published");
  url.searchParams.set("select[title]", "true");
  url.searchParams.set("select[slug]", "true");
  url.searchParams.set("select[excerpt]", "true");
  url.searchParams.set("select[content]", "true");
  url.searchParams.set("select[publishedAt]", "true");
  url.searchParams.set("select[_status]", "true");
  return url.href;
}

function latestPost(doc: unknown): LatestPost | undefined {
  if (!isRecord(doc)) return undefined;
  if (doc._status !== "published") return undefined;
  if (typeof doc.title !== "string" || doc.title.trim().length === 0) return undefined;
  if (typeof doc.slug !== "string" || !slugPattern.test(doc.slug)) return undefined;
  if (typeof doc.publishedAt !== "string" || formatPublishedDate(doc.publishedAt) === null) return undefined;
  return {
    slug: doc.slug,
    title: doc.title,
    publishedAt: doc.publishedAt,
    excerpt: typeof doc.excerpt === "string" ? doc.excerpt : "",
    readingMinutes: readingMinutes(doc.content),
  };
}

function latestPosts(payload: unknown): readonly LatestPost[] | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.docs)) return undefined;
  const posts: LatestPost[] = [];
  for (const doc of payload.docs) {
    const post = latestPost(doc);
    if (post) posts.push(post);
  }
  posts.sort((left, right) => Date.parse(right.publishedAt) - Date.parse(left.publishedAt));
  return posts.slice(0, limit);
}

function logFailure(detail: { readonly status?: number; readonly reason?: string }): void {
  console.error({ source: "latest-writing", ...detail });
}

export async function loadLatestPosts(options?: LoadLatestPostsOptions): Promise<readonly LatestPost[]> {
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  try {
    const response = await fetchImpl(publishedPostsUrl(), {
      next: { revalidate: revalidateSeconds, tags: [latestWritingTag] },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      logFailure({ status: response.status });
      return [];
    }
    const payload: unknown = await response.json();
    const posts = latestPosts(payload);
    if (!posts) {
      logFailure({ reason: "unexpected-payload" });
      return [];
    }
    return posts;
  } catch (error) {
    logFailure({ reason: error instanceof Error ? error.name : "Error" });
    return [];
  }
}
