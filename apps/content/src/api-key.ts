import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { permissionsFromDoc, type ApiKeyPermissions } from "./api-key-permissions";

export const apiKeyScopes = ["blog", "note", "journal"] as const;

export type ApiKeyScope = (typeof apiKeyScopes)[number];

const tokenPrefix = "sk_live_";
const displayPrefixLength = 12;

export type ApiKeyToken = string & { readonly __brand: "ApiKeyToken" };
export type ApiKeyHash = string & { readonly __brand: "ApiKeyHash" };

export function isApiKeyScope(value: unknown): value is ApiKeyScope {
  return apiKeyScopes.some((scope) => scope === value);
}

export function isApiKeyToken(value: string): value is ApiKeyToken {
  return value.startsWith(tokenPrefix) && value.length >= tokenPrefix.length + 20 && !/\s/.test(value);
}

export function isApiKeyHash(value: string): value is ApiKeyHash {
  return /^[a-f0-9]{64}$/.test(value);
}

export function hashApiKey(token: ApiKeyToken): ApiKeyHash {
  const hex = createHash("sha256").update(token).digest("hex");
  if (!isApiKeyHash(hex)) throw new Error("API key hash was not sha256 hex.");
  return hex;
}

export type MintedApiKey = {
  readonly token: ApiKeyToken;
  readonly prefix: string;
  readonly tokenHash: ApiKeyHash;
};

export function mintApiKey(): MintedApiKey {
  const candidate = `${tokenPrefix}${randomBytes(32).toString("base64url")}`;
  if (!isApiKeyToken(candidate)) throw new Error("Minted API key was not a token.");
  return {
    token: candidate,
    prefix: candidate.slice(0, displayPrefixLength),
    tokenHash: hashApiKey(candidate),
  };
}

export type StoredApiKey = {
  readonly id: number;
  readonly name: string;
  readonly prefix: string;
  readonly tokenHash: ApiKeyHash;
  readonly scopes: readonly ApiKeyScope[];
  readonly permissions: ApiKeyPermissions;
  readonly revoked: boolean;
};

export function storedApiKey(doc: unknown): StoredApiKey | undefined {
  if (typeof doc !== "object" || doc === null) return undefined;
  if (!("id" in doc) || typeof doc.id !== "number") return undefined;
  if (!("name" in doc) || typeof doc.name !== "string" || doc.name.length === 0) return undefined;
  if (!("prefix" in doc) || typeof doc.prefix !== "string" || doc.prefix.length === 0) return undefined;
  if (!("tokenHash" in doc) || typeof doc.tokenHash !== "string" || !isApiKeyHash(doc.tokenHash)) return undefined;
  if (!("scopes" in doc) || !Array.isArray(doc.scopes) || !doc.scopes.every(isApiKeyScope)) return undefined;
  const permissions = permissionsFromDoc(doc);
  if (!permissions) return undefined;
  const revoked = !("revoked" in doc) || doc.revoked == null ? false : doc.revoked;
  if (typeof revoked !== "boolean") return undefined;
  return {
    id: doc.id,
    name: doc.name,
    prefix: doc.prefix,
    tokenHash: doc.tokenHash,
    scopes: doc.scopes,
    permissions,
    revoked,
  };
}

type Bearer = { readonly kind: "absent" } | { readonly kind: "present"; readonly token: string };

export function readBearer(header: string | null): Bearer {
  if (header === null) return { kind: "absent" };
  const trimmed = header.trim();
  if (trimmed.length === 0) return { kind: "absent" };
  const scheme = trimmed.slice(0, 7);
  if (scheme.toLowerCase() !== "bearer ") return { kind: "absent" };
  return { kind: "present", token: trimmed.slice(7).trim() };
}

export type AgentDecision =
  | { readonly kind: "anonymous" }
  | { readonly kind: "rejected" }
  | { readonly kind: "key"; readonly id: number; readonly scopes: readonly ApiKeyScope[]; readonly permissions: ApiKeyPermissions };

function hashesMatch(computed: ApiKeyHash, stored: ApiKeyHash): boolean {
  const left = Buffer.from(computed);
  const right = Buffer.from(stored);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** The decision carries no token and no hash. */
export function decideAgentAuth(input: {
  readonly authorization: string | null;
  readonly match: StoredApiKey | undefined;
}): AgentDecision {
  const bearer = readBearer(input.authorization);
  if (bearer.kind === "absent") return { kind: "anonymous" };
  if (!isApiKeyToken(bearer.token)) return { kind: "rejected" };
  if (!input.match || input.match.revoked) return { kind: "rejected" };
  if (!hashesMatch(hashApiKey(bearer.token), input.match.tokenHash)) return { kind: "rejected" };
  return { kind: "key", id: input.match.id, scopes: input.match.scopes, permissions: input.match.permissions };
}
