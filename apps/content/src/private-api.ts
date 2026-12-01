import { sessionCookieName } from "@snicol/auth/session";

export const privateCacheControl = "private, no-store";

const privateRoots = new Set(["api-keys", "graphql", "graphql-playground", "journal", "notes"]);

export function marksPrivateApi(input: {
  readonly cookie: string | null;
  readonly slug: readonly string[] | undefined;
  readonly status: number;
}): boolean {
  if (input.status === 401 || input.status === 403) return true;
  const [root, second] = input.slug ?? [];
  if (root !== undefined && privateRoots.has(root)) return true;
  if (root !== "media") return false;
  if (second === "file") {
    if (input.status === 401 || input.status === 403) return true;
    return (input.cookie ?? "").includes(`${sessionCookieName}=`);
  }
  const isCollection = second === undefined;
  const isDocument = second !== undefined && input.slug?.length === 2;
  return (isCollection || isDocument) && (input.status === 401 || input.status === 403);
}

export function privateDenied(): Response {
  return new Response(null, {
    status: 403,
    headers: {
      "Cache-Control": privateCacheControl,
      "X-Robots-Tag": "noindex",
    },
  });
}

export function privateApiResponse(input: {
  readonly cookie: string | null;
  readonly response: Response;
  readonly slug: readonly string[] | undefined;
}): Response {
  if (!marksPrivateApi({ cookie: input.cookie, slug: input.slug, status: input.response.status })) {
    return input.response;
  }
  const headers = new Headers(input.response.headers);
  headers.set("Cache-Control", privateCacheControl);
  headers.set("X-Robots-Tag", "noindex");
  return new Response(input.response.body, {
    headers,
    status: input.response.status,
    statusText: input.response.statusText,
  });
}
