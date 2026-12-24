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
  readonly email?: string;
  readonly userId?: string;
  readonly userAgent?: string | null;
  readonly env?: NodeJS.ProcessEnv;
  readonly fetchImpl?: typeof fetch;
}): Promise<IssuedDbSession | undefined> {
  const env = input.env ?? process.env;
  const response = await postInternal(
    "/cms/api/internal/auth/sessions",
    {
      email: input.email && input.email.length > 0 ? input.email : undefined,
      userId: input.userId && input.userId.length > 0 ? input.userId : undefined,
      userAgent: input.userAgent ?? null,
    },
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

async function postInternalJson(
  path: string,
  body: unknown,
  env: NodeJS.ProcessEnv,
): Promise<unknown> {
  const response = await postInternal(path, body, env, globalThis.fetch);
  if (!response?.ok) {
    await response?.body?.cancel();
    return undefined;
  }
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function asUser(
  value: unknown,
):
  | {
      id: string;
      displayName: string;
      active: boolean;
      email: string;
      role: "owner" | "member";
    }
  | undefined {
  if (!isRecord(value)) return undefined;
  if (typeof value.id !== "string" || typeof value.displayName !== "string" || typeof value.email !== "string") {
    return undefined;
  }
  if (value.role !== "owner" && value.role !== "member") return undefined;
  if (value.email.length === 0) return undefined;
  return {
    id: value.id,
    displayName: value.displayName,
    active: value.active === true,
    email: value.email,
    role: value.role,
  };
}

function asPasskey(value: unknown):
  | {
      id: string;
      userId: string;
      credentialId: string;
      publicKey: string;
      counter: number;
      transports: string[];
      label: string | null;
      createdAt: string;
      lastUsedAt: string | null;
      userActive?: boolean;
      email?: string;
      role?: "owner" | "member";
    }
  | undefined {
  if (!isRecord(value)) return undefined;
  if (typeof value.id !== "string" || typeof value.userId !== "string") return undefined;
  if (typeof value.credentialId !== "string" || typeof value.publicKey !== "string") return undefined;
  if (typeof value.counter !== "number" || typeof value.createdAt !== "string") return undefined;
  const transports = Array.isArray(value.transports)
    ? value.transports.filter((item): item is string => typeof item === "string")
    : [];
  return {
    id: value.id,
    userId: value.userId,
    credentialId: value.credentialId,
    publicKey: value.publicKey,
    counter: value.counter,
    transports,
    label: typeof value.label === "string" ? value.label : null,
    createdAt: value.createdAt,
    lastUsedAt: typeof value.lastUsedAt === "string" ? value.lastUsedAt : null,
    userActive: value.userActive === true,
    email: typeof value.email === "string" ? value.email : undefined,
    role: value.role === "owner" || value.role === "member" ? value.role : undefined,
  };
}

export async function remoteLookupUser(
  input: { readonly email?: string; readonly userId?: string },
  env: NodeJS.ProcessEnv = process.env,
) {
  return asUser(await postInternalJson("/cms/api/internal/auth/credentials", { op: "lookup-user", ...input }, env));
}

export async function remoteListPasskeys(userId: string, env: NodeJS.ProcessEnv = process.env) {
  const payload = await postInternalJson("/cms/api/internal/auth/credentials", { op: "list-passkeys", userId }, env);
  if (!isRecord(payload) || !Array.isArray(payload.passkeys)) return [];
  return payload.passkeys.flatMap((item) => {
    const passkey = asPasskey(item);
    return passkey ? [passkey] : [];
  });
}

export async function remoteLookupPasskey(credentialId: string, env: NodeJS.ProcessEnv = process.env) {
  const passkey = asPasskey(
    await postInternalJson("/cms/api/internal/auth/credentials", { op: "lookup-passkey", credentialId }, env),
  );
  if (!passkey || typeof passkey.email !== "string" || (passkey.role !== "owner" && passkey.role !== "member")) {
    return undefined;
  }
  return { ...passkey, userActive: passkey.userActive === true, email: passkey.email, role: passkey.role };
}

export async function remoteInsertPasskey(
  input: {
    readonly userId: string;
    readonly credentialId: string;
    readonly publicKey: string;
    readonly counter: number;
    readonly transports: readonly string[];
    readonly label: string;
  },
  env: NodeJS.ProcessEnv = process.env,
) {
  return asPasskey(await postInternalJson("/cms/api/internal/auth/credentials", { op: "insert-passkey", ...input }, env));
}

export async function remoteUpdatePasskeyUse(
  input: { readonly id: string; readonly counter: number },
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  const payload = await postInternalJson("/cms/api/internal/auth/credentials", { op: "update-passkey", ...input }, env);
  return isRecord(payload) && payload.ok === true;
}

export async function remoteLookupTotp(userId: string, env: NodeJS.ProcessEnv = process.env) {
  const payload = await postInternalJson("/cms/api/internal/auth/credentials", { op: "lookup-totp", userId }, env);
  if (!isRecord(payload)) return undefined;
  if (typeof payload.id !== "string" || typeof payload.userId !== "string") return undefined;
  if (typeof payload.secretEncrypted !== "string" || typeof payload.createdAt !== "string") return undefined;
  return {
    id: payload.id,
    userId: payload.userId,
    secretEncrypted: payload.secretEncrypted,
    createdAt: payload.createdAt,
    lastUsedAt: typeof payload.lastUsedAt === "string" ? payload.lastUsedAt : null,
  };
}

export async function remoteReplaceTotp(
  input: { readonly userId: string; readonly secretEncrypted: string },
  env: NodeJS.ProcessEnv = process.env,
) {
  const payload = await postInternalJson("/cms/api/internal/auth/credentials", { op: "replace-totp", ...input }, env);
  if (!isRecord(payload)) return undefined;
  if (typeof payload.id !== "string" || typeof payload.userId !== "string") return undefined;
  if (typeof payload.secretEncrypted !== "string" || typeof payload.createdAt !== "string") return undefined;
  return {
    id: payload.id,
    userId: payload.userId,
    secretEncrypted: payload.secretEncrypted,
    createdAt: payload.createdAt,
    lastUsedAt: typeof payload.lastUsedAt === "string" ? payload.lastUsedAt : null,
  };
}

export async function remoteTouchTotp(id: string, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  await postInternalJson("/cms/api/internal/auth/credentials", { op: "touch-totp", id }, env);
}

export async function remoteDeleteCredential(
  input: { readonly userId: string; readonly credentialRowId: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  const payload = await postInternalJson("/cms/api/internal/auth/credentials", { op: "delete-credential", ...input }, env);
  return isRecord(payload) && payload.ok === true;
}

export async function remoteListAccountSessions(
  input: { readonly userId: string; readonly currentSessionId?: string },
  env: NodeJS.ProcessEnv = process.env,
) {
  const payload = await postInternalJson("/cms/api/internal/auth/credentials", { op: "list-sessions", ...input }, env);
  if (!isRecord(payload) || !Array.isArray(payload.sessions)) return [];
  return payload.sessions.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== "string") return [];
    if (typeof item.createdAt !== "string" || typeof item.lastSeenAt !== "string") return [];
    return [
      {
        id: item.id,
        createdAt: item.createdAt,
        lastSeenAt: item.lastSeenAt,
        userAgent: typeof item.userAgent === "string" ? item.userAgent : null,
        current: item.current === true,
      },
    ];
  });
}

export async function remoteVerifyPassword(
  input: { readonly email: string; readonly password: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ readonly email: string; readonly role: "owner" | "member" } | undefined> {
  const payload = await postInternalJson("/cms/api/internal/auth/credentials", { op: "verify-password", ...input }, env);
  if (!isRecord(payload) || payload.ok !== true) return undefined;
  if (typeof payload.email !== "string" || (payload.role !== "owner" && payload.role !== "member")) return undefined;
  return { email: payload.email, role: payload.role };
}

export async function remoteAdminRequest(
  body: unknown,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ readonly status: number; readonly payload: unknown } | undefined> {
  const response = await postInternal("/cms/api/internal/admin", body, env, globalThis.fetch);
  if (!response) return undefined;
  try {
    const payload: unknown = await response.json();
    return { status: response.status, payload };
  } catch {
    return { status: response.status, payload: undefined };
  }
}

export async function remoteRevokeOtherSessions(
  input: { readonly userId: string; readonly currentSessionId?: string },
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  const payload = await postInternalJson("/cms/api/internal/auth/credentials", { op: "revoke-others", ...input }, env);
  return isRecord(payload) && typeof payload.revoked === "number" ? payload.revoked : 0;
}
