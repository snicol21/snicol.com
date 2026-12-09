import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

export const dynamic = "force-dynamic";

const secretHeader = "x-revalidate-secret";
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type RevalidateEnv = {
  readonly REVALIDATE_SECRET?: string;
  readonly [key: string]: string | undefined;
};

function secretMatches(expected: string, provided: string): boolean {
  const left = createHash("sha256").update(expected).digest();
  const right = createHash("sha256").update(provided).digest();
  return timingSafeEqual(left, right);
}

export function blogRevalidateResponse(
  request: Request,
  env: RevalidateEnv,
  revalidate: (tag: string) => void,
): Response {
  const headers = { "cache-control": "no-store" };
  const expected = env.REVALIDATE_SECRET?.trim() ?? "";
  if (expected.length === 0) return new Response(null, { status: 401, headers });
  const provided = request.headers.get(secretHeader) ?? "";
  if (!secretMatches(expected, provided)) return new Response(null, { status: 401, headers });
  revalidate("blog-posts");
  for (const slug of new URL(request.url).searchParams.getAll("slug")) {
    if (slugPattern.test(slug)) revalidate(`blog-post:${slug}`);
  }
  return new Response(null, { status: 200, headers });
}

export function POST(request: Request): Response {
  return blogRevalidateResponse(request, process.env, (tag) => {
    revalidateTag(tag, { expire: 0 });
  });
}
