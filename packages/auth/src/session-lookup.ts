import { dbSessionOpaque, hashDbSessionToken, isDbSessionToken } from "./db-session";
import { lookupRemoteSession, revokeRemoteSession, createRemoteSession } from "./internal-auth";
import {
  createPostgresSession,
  lookupPostgresSession,
  postgresAuthConfigured,
  revokePostgresSession,
} from "./postgres-sessions";
import { readSession, type Session } from "./session";
import type { IssuedDbSession } from "./db-session";

export async function lookupDbSession(input: {
  readonly token: string;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): Promise<Session | undefined> {
  const env = input.env ?? process.env;
  const opaque = dbSessionOpaque(input.token);
  if (!opaque) return undefined;
  const tokenHash = hashDbSessionToken(opaque);
  if (postgresAuthConfigured(env)) {
    return lookupPostgresSession(tokenHash, input.nowMs, env);
  }
  return lookupRemoteSession(input.token, env);
}

export async function issueDbSession(input: {
  readonly email?: string;
  readonly userId?: string;
  readonly userAgent?: string | null;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): Promise<IssuedDbSession | undefined> {
  const env = input.env ?? process.env;
  if (postgresAuthConfigured(env)) {
    return createPostgresSession({
      email: input.email,
      userId: input.userId,
      userAgent: input.userAgent,
      nowMs: input.nowMs,
      env,
    });
  }
  return createRemoteSession({ email: input.email, userId: input.userId, userAgent: input.userAgent, env });
}

export async function revokeDbSession(input: {
  readonly token: string | undefined;
  readonly env?: NodeJS.ProcessEnv;
}): Promise<void> {
  if (!input.token || !isDbSessionToken(input.token)) return;
  const env = input.env ?? process.env;
  const opaque = dbSessionOpaque(input.token);
  if (!opaque) return;
  if (postgresAuthConfigured(env)) {
    await revokePostgresSession(hashDbSessionToken(opaque), env);
    return;
  }
  await revokeRemoteSession(input.token, env);
}

export async function readAuthSession(input: {
  readonly secret: Uint8Array | undefined;
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): Promise<Session | undefined> {
  if (!input.token) return undefined;
  if (isDbSessionToken(input.token)) {
    return lookupDbSession({ token: input.token, nowMs: input.nowMs, env: input.env });
  }
  if (!input.secret) return undefined;
  return readSession(input.secret, input.token, input.nowMs);
}
