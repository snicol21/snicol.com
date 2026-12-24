import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { portfolioProjectsTag } from "../../../content/projects-page";

export const dynamic = "force-dynamic";

const secretHeader = "x-revalidate-secret";

type RevalidateEnv = {
  readonly REVALIDATE_SECRET?: string;
  readonly [key: string]: string | undefined;
};

function secretMatches(expected: string, provided: string): boolean {
  const left = createHash("sha256").update(expected).digest();
  const right = createHash("sha256").update(provided).digest();
  return timingSafeEqual(left, right);
}

export function portfolioRevalidateResponse(
  request: Request,
  env: RevalidateEnv,
  revalidate: (tag: string) => void,
): Response {
  const headers = { "cache-control": "no-store" };
  const expected = env.REVALIDATE_SECRET?.trim() ?? "";
  if (expected.length === 0) return new Response(null, { status: 401, headers });
  const provided = request.headers.get(secretHeader) ?? "";
  if (!secretMatches(expected, provided)) return new Response(null, { status: 401, headers });
  revalidate(portfolioProjectsTag);
  return new Response(null, { status: 200, headers });
}

export function POST(request: Request): Response {
  return portfolioRevalidateResponse(request, process.env, (tag) => {
    revalidateTag(tag, { expire: 0 });
    revalidatePath("/");
    revalidatePath("/[slug]", "page");
  });
}
