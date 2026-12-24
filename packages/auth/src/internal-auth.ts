import { createHash, timingSafeEqual } from "node:crypto";
import { parseAuthSecret, readEnvValue } from "./config";
import { contentApiOrigin } from "./content-origin";
import { dbSessionOpaque, hashDbSessionToken, isDbSessionToken, type IssuedDbSession } from "./db-session";
import { isAuthRole } from "./grants";
import type { Session } from "./session";

export const internalAuthHeader = "x-snicol-auth-secret";
const timeoutMs = 2000;

export function secretMatches(expected: string, provided: string): boolean {
  const left = createHash("sha256").update(expected).digest();
  const right = createHash("sha256").update(provided).digest();
  return timingSafeEqual(left, right);
}

export function internalAuthAllowed(request: Request, env: NodeJS.ProcessEnv = process.env): boolean {
  const expected = readEnvValue(env, "SNICOL_AUTH_SECRET");
  if (!expected || !parseAuthSecret(expected)) return false;
  const provided = request.headers.get(internalAuthHeader) ?? "";
  if (provided.length === 0) return false;
  return secretMatches(expected, provided);
}

export function internalAuthDenied(): Response {
  return new Response(null, {
    status: 401,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function sessionFromUnknown(value: unknown): Session | undefined {
  if (!isRecord(value)) return undefined;
  if (typeof value.subject !== "string" || value.subject.length === 0) return undefined;
  if (typeof value.expiresAt !== "number" || !Number.isInteger(value.expiresAt)) return undefined;
  const session: Session = {
    subject: value.subject,
    expiresAt: value.expiresAt,
    userId: typeof value.userId === "string" ? value.userId : undefined,
    role: isAuthRole(value.role) ? value.role : undefined,
    grants: Array.isArray(value.grants)
      ? value.grants.filter((item): item is string => typeof item === "string")
      : undefined,
    sessionId: typeof value.sessionId === "string" ? value.sessionId : undefined,
  };
  return session;
}

async function postInternal(
  path: string,
  body: unknown,
  env: NodeJS.ProcessEnv,
  fetchImpl: typeof fetch,
): Promise<Response | undefined> {
  const origin = contentApiOrigin(env);
  const secret = readEnvValue(env, "SNICOL_AUTH_SECRET");
  if (!origin || !secret) return undefined;
  try {
    return await fetchImpl(new URL(path, origin), {
      method: "POST",
      cache: "no-store",
      headers: {
        "content-type": "application/json",
        [internalAuthHeader]: secret,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return undefined;
  }
}

export async function createRemoteSession(input: {
  readonly userAgent?: string | null;
  readonly env?: NodeJS.ProcessEnv;
  readonly fetchImpl?: typeof fetch;
}): Promise<IssuedDbSession | undefined> {
  const env = input.env ?? process.env;
  const response = await postInternal(
    "/cms/api/internal/auth/sessions",
    { handle: "spencer", userAgent: input.userAgent ?? null },
    env,
    input.fetchImpl ?? globalThis.fetch,
  );
  if (!response?.ok) {
    await response?.body?.cancel();
    return undefined;
  }
  try {
    const payload: unknown = await response.json();
    if (!isRecord(payload) || typeof payload.token !== "string" || !isDbSessionToken(payload.token)) return undefined;
    const session = sessionFromUnknown(payload.session);
    if (!session) return undefined;
    return { token: payload.token, expiresAt: session.expiresAt, session };
  } catch {
    return undefined;
  }
}

export async function lookupRemoteSession(
  token: string,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<Session | undefined> {
  if (!dbSessionOpaque(token)) return undefined;
  const response = await postInternal("/cms/api/internal/auth/verify", { token }, env, fetchImpl);
  if (!response?.ok) {
    await response?.body?.cancel();
    return undefined;
  }
  try {
    return sessionFromUnknown(await response.json());
  } catch {
    return undefined;
  }
}

export async function revokeRemoteSession(
  token: string,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<boolean> {
  if (!isDbSessionToken(token)) return false;
  const response = await postInternal("/cms/api/internal/auth/revoke", { token }, env, fetchImpl);
  if (!response) return false;
  await response.body?.cancel();
  return response.ok;
}

export function tokenHashFromCookie(token: string): string | undefined {
  const opaque = dbSessionOpaque(token);
  if (!opaque) return undefined;
  return hashDbSessionToken(opaque);
}
