import { parseAuthSecret, readEnvValue } from "./config";
import { readSession, sessionCookieName, type Session } from "./session";
import { readAuthSession } from "./session-lookup";

export { sessionCookieName };
export type { Session };

export function authSecret(env: NodeJS.ProcessEnv = process.env): Uint8Array | undefined {
  const secret = parseAuthSecret(readEnvValue(env, "SNICOL_AUTH_SECRET"));
  if (!secret || secret.byteLength < 32) return undefined;
  return secret;
}

export function cookieValue(header: string | null | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq) !== name) continue;
    try {
      return decodeURIComponent(trimmed.slice(eq + 1));
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function verifiedSession(input: {
  readonly token?: string | undefined;
  readonly cookieHeader?: string | null;
  readonly nowMs?: number;
  readonly env?: NodeJS.ProcessEnv;
}): Promise<Session | undefined> {
  const env = input.env ?? process.env;
  const secret = authSecret(env);
  if (!secret) return undefined;
  const token = input.token ?? cookieValue(input.cookieHeader, sessionCookieName);
  return readAuthSession({
    secret,
    token,
    nowMs: input.nowMs ?? Date.now(),
    env,
  });
}

/** HMAC-only v1 check. Dual-accept callers should use `verifiedSession`. */
export function verifiedLegacySession(input: {
  readonly token?: string | undefined;
  readonly cookieHeader?: string | null;
  readonly nowMs?: number;
  readonly env?: NodeJS.ProcessEnv;
}): Session | undefined {
  const secret = authSecret(input.env ?? process.env);
  if (!secret) return undefined;
  const token = input.token ?? cookieValue(input.cookieHeader, sessionCookieName);
  return readSession(secret, token, input.nowMs ?? Date.now());
}
