import { createHash, randomBytes } from "node:crypto";
import { ownerSections, type AuthRole } from "./grants";
import { sessionMaxAgeSeconds, type Session } from "./session";

export const dbSessionPrefix = "v2.";
export const ownerHandle = "spencer";
export const ownerEmail = "spencer.nicol@gmail.com";

export type IssuedDbSession = {
  readonly token: string;
  readonly expiresAt: number;
  readonly session: Session;
};

export function isDbSessionToken(token: string | undefined): token is string {
  return typeof token === "string" && token.startsWith(dbSessionPrefix) && token.length > dbSessionPrefix.length;
}

export function dbSessionOpaque(token: string): string | undefined {
  if (!isDbSessionToken(token)) return undefined;
  const opaque = token.slice(dbSessionPrefix.length);
  if (!/^[A-Za-z0-9_-]+$/.test(opaque)) return undefined;
  return opaque;
}

export function hashDbSessionToken(opaque: string): string {
  return createHash("sha256").update(opaque).digest("hex");
}

export function mintDbSessionToken(): { readonly token: string; readonly tokenHash: string } {
  const opaque = randomBytes(32).toString("base64url");
  return { token: `${dbSessionPrefix}${opaque}`, tokenHash: hashDbSessionToken(opaque) };
}

export function dbSessionExpiry(nowMs: number): { readonly expiresAtMs: number; readonly expiresAt: number } {
  const expiresAt = Math.floor(nowMs / 1000) + sessionMaxAgeSeconds;
  return { expiresAt, expiresAtMs: expiresAt * 1000 };
}

export function sessionFromDbRow(input: {
  readonly userId: string;
  readonly handle: string;
  readonly role: AuthRole;
  readonly grants: readonly string[];
  readonly sessionId: string;
  readonly expiresAt: number;
}): Session {
  const grants = input.role === "owner" ? [...ownerSections] : input.grants.filter((section) => section !== "admin");
  return {
    subject: input.handle,
    expiresAt: input.expiresAt,
    userId: input.userId,
    role: input.role,
    grants,
    sessionId: input.sessionId,
  };
}
