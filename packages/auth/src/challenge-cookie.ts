import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { parseAuthSecret, readEnvValue } from "./config";
import { sessionCookieOptions, type SessionCookieOptions } from "./session";

export const webauthnChallengeCookie = "snicol_webauthn";
export const totpSetupCookie = "snicol_totp_setup";
export const challengeTtlMs = 5 * 60 * 1000;

export type ChallengePurpose = "register" | "login";

export type WebAuthnChallenge = {
  readonly purpose: ChallengePurpose;
  readonly challenge: string;
  readonly nonce: string;
  readonly userId?: string;
  readonly expiresAt: number;
};

export type TotpSetupChallenge = {
  readonly secret: string;
  readonly nonce: string;
  readonly userId: string;
  readonly expiresAt: number;
};

type SignedCookie = {
  readonly name: string;
  readonly value: string;
  readonly options: SessionCookieOptions;
};

const consumed = new Map<string, number>();

function pruneConsumed(nowMs: number) {
  for (const [nonce, expiresAt] of consumed) {
    if (expiresAt <= nowMs) consumed.delete(nonce);
  }
}

function secretBytes(env: NodeJS.ProcessEnv = process.env): Uint8Array | undefined {
  return parseAuthSecret(readEnvValue(env, "SNICOL_AUTH_SECRET"));
}

function signPayload(secret: Uint8Array, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function encodeSigned(secret: Uint8Array, body: unknown): string {
  const payload = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  return `${payload}.${signPayload(secret, payload)}`;
}

function decodeSigned(secret: Uint8Array, token: string | undefined): unknown {
  if (!token) return undefined;
  const parts = token.split(".");
  if (parts.length !== 2) return undefined;
  const [payload, mac] = parts;
  if (!payload || !mac) return undefined;
  const expected = createHmac("sha256", secret).update(payload).digest();
  const actual = Buffer.from(mac, "base64url");
  if (actual.length !== expected.length) return undefined;
  if (!timingSafeEqual(actual, expected)) return undefined;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function challengeCookieOptions(maxAgeSeconds: number): SessionCookieOptions {
  return sessionCookieOptions(maxAgeSeconds, undefined);
}

export function serializeChallengeCookie(cookie: SignedCookie): string {
  const parts = [
    `${cookie.name}=${cookie.value}`,
    `Max-Age=${cookie.options.maxAge}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (cookie.options.secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearChallengeCookie(name: string): SignedCookie {
  return { name, value: "", options: challengeCookieOptions(0) };
}

export function mintWebAuthnChallenge(input: {
  readonly purpose: ChallengePurpose;
  readonly challenge: string;
  readonly userId?: string;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): { readonly cookie: SignedCookie; readonly record: WebAuthnChallenge } | undefined {
  const secret = secretBytes(input.env);
  if (!secret) return undefined;
  const record: WebAuthnChallenge = {
    purpose: input.purpose,
    challenge: input.challenge,
    nonce: randomBytes(16).toString("base64url"),
    userId: input.userId,
    expiresAt: input.nowMs + challengeTtlMs,
  };
  return {
    record,
    cookie: {
      name: webauthnChallengeCookie,
      value: encodeSigned(secret, { v: 1, ...record }),
      options: challengeCookieOptions(Math.ceil(challengeTtlMs / 1000)),
    },
  };
}

export function readWebAuthnChallenge(input: {
  readonly token: string | undefined;
  readonly purpose: ChallengePurpose;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): WebAuthnChallenge | undefined {
  const secret = secretBytes(input.env);
  if (!secret) return undefined;
  const parsed = decodeSigned(secret, input.token);
  if (!isRecord(parsed) || parsed.v !== 1) return undefined;
  if (parsed.purpose !== input.purpose) return undefined;
  if (typeof parsed.challenge !== "string" || parsed.challenge.length === 0) return undefined;
  if (typeof parsed.nonce !== "string" || parsed.nonce.length === 0) return undefined;
  if (typeof parsed.expiresAt !== "number" || !Number.isInteger(parsed.expiresAt)) return undefined;
  if (parsed.expiresAt <= input.nowMs) return undefined;
  if (parsed.userId !== undefined && typeof parsed.userId !== "string") return undefined;
  return {
    purpose: input.purpose,
    challenge: parsed.challenge,
    nonce: parsed.nonce,
    userId: typeof parsed.userId === "string" ? parsed.userId : undefined,
    expiresAt: parsed.expiresAt,
  };
}

export function consumeChallengeNonce(nonce: string, expiresAt: number, nowMs: number): boolean {
  pruneConsumed(nowMs);
  if (consumed.has(nonce)) return false;
  consumed.set(nonce, expiresAt);
  return true;
}

export function mintTotpSetupChallenge(input: {
  readonly secret: string;
  readonly userId: string;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): { readonly cookie: SignedCookie; readonly record: TotpSetupChallenge } | undefined {
  const secret = secretBytes(input.env);
  if (!secret) return undefined;
  const record: TotpSetupChallenge = {
    secret: input.secret,
    nonce: randomBytes(16).toString("base64url"),
    userId: input.userId,
    expiresAt: input.nowMs + challengeTtlMs,
  };
  return {
    record,
    cookie: {
      name: totpSetupCookie,
      value: encodeSigned(secret, { v: 1, purpose: "totp-setup", ...record }),
      options: challengeCookieOptions(Math.ceil(challengeTtlMs / 1000)),
    },
  };
}

export function readTotpSetupChallenge(input: {
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): TotpSetupChallenge | undefined {
  const secret = secretBytes(input.env);
  if (!secret) return undefined;
  const parsed = decodeSigned(secret, input.token);
  if (!isRecord(parsed) || parsed.v !== 1 || parsed.purpose !== "totp-setup") return undefined;
  if (typeof parsed.secret !== "string" || parsed.secret.length === 0) return undefined;
  if (typeof parsed.nonce !== "string" || parsed.nonce.length === 0) return undefined;
  if (typeof parsed.userId !== "string" || parsed.userId.length === 0) return undefined;
  if (typeof parsed.expiresAt !== "number" || !Number.isInteger(parsed.expiresAt)) return undefined;
  if (parsed.expiresAt <= input.nowMs) return undefined;
  return {
    secret: parsed.secret,
    nonce: parsed.nonce,
    userId: parsed.userId,
    expiresAt: parsed.expiresAt,
  };
}

export function resetConsumedChallenges() {
  consumed.clear();
}
