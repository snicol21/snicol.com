import type { Payload, PayloadRequest } from "payload";
import { decideAgentAuth, hashApiKey, isApiKeyToken, readBearer, storedApiKey, type ApiKeyScope } from "./api-key";
import type { ApiKeyPermissions } from "./api-key-permissions";
import { privateCacheControl } from "./private-api";

const decisions = new WeakMap<Headers, ReturnType<typeof decideAgentAuth>>();

export async function resolveAgent(headers: Headers, payload: Payload) {
  const cached = decisions.get(headers);
  if (cached) return cached;
  const authorization = headers.get("authorization");
  const bearer = readBearer(authorization);
  if (bearer.kind === "absent") {
    const decision = decideAgentAuth({ authorization, match: undefined });
    decisions.set(headers, decision);
    return decision;
  }
  if (!isApiKeyToken(bearer.token)) {
    const decision = decideAgentAuth({ authorization, match: undefined });
    decisions.set(headers, decision);
    return decision;
  }
  const found = await payload.find({
    collection: "api-keys",
    context: { readApiKeyHash: true },
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: { tokenHash: { equals: hashApiKey(bearer.token) } },
  });
  const decision = decideAgentAuth({ authorization, match: storedApiKey(found.docs[0]) });
  decisions.set(headers, decision);
  return decision;
}

export function unauthorizedResponse(): Response {
  return Response.json(
    { errors: [{ message: "Unauthorized" }] },
    {
      status: 401,
      headers: {
        "Cache-Control": privateCacheControl,
        "X-Robots-Tag": "noindex",
      },
    },
  );
}

export async function unauthorizedAgentResponse(request: Request | undefined): Promise<Response | null> {
  if (!request) return null;
  const bearer = readBearer(request.headers.get("authorization"));
  if (bearer.kind === "absent") return null;
  const { getPayload } = await import("payload");
  const { default: config } = await import("@payload-config");
  const payload = await getPayload({ config });
  const decision = await resolveAgent(request.headers, payload);
  if (decision.kind !== "rejected") return null;
  return unauthorizedResponse();
}

export function apiKeyUser(input: {
  readonly id: number;
  readonly scopes: readonly ApiKeyScope[];
  readonly permissions: ApiKeyPermissions;
}): {
  readonly id: number;
  readonly collection: "users";
  readonly email: string;
  readonly name: string;
  readonly sub: string;
  readonly roles: [];
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly _strategy: "api-key";
  readonly kind: "api-key";
  readonly scopes: readonly ApiKeyScope[];
  readonly permissions: ApiKeyPermissions;
} {
  const stamp = new Date(0).toISOString();
  return {
    id: input.id,
    collection: "users",
    email: `api-key-${input.id}@keys.invalid`,
    name: "API key",
    sub: `api-key:${input.id}`,
    roles: [],
    createdAt: stamp,
    updatedAt: stamp,
    _strategy: "api-key",
    kind: "api-key",
    scopes: input.scopes,
    permissions: input.permissions,
  };
}

export function requestContextReadsHash(req: PayloadRequest | undefined): boolean {
  return req?.context?.readApiKeyHash === true;
}
