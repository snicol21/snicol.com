import { readAuthConfig, readEnvValue, parseCookieDomain } from "./config";
import { loginRedirect, safeNextPath } from "./next-path";
import { parsePasswordHash, verifyPassword } from "./password";
import { ownerEmail, ownerHandle } from "./db-session";
import { storeLookupUser, storeVerifyPassword } from "./credentials-store";
import { identifierLooksLikeEmail, normalizeHandle, normalizeIdentifier } from "./postgres-admin";
import { readOwnerPasswordHash, postgresAuthConfigured } from "./postgres-sessions";
import {
  serializeSessionCookie,
  sessionCookieName,
  sessionCookieOptions,
  sessionMaxAgeSeconds,
  signSession,
  type SessionCookie,
} from "./session";
import { issueDbSession, revokeDbSession } from "./session-lookup";
import { cookieValue } from "./verified-session";

export const failureDelayMs = 400;
const attemptLimit = 8;
const attemptWindowMs = 15 * 60 * 1000;
const attemptMapLimit = 1000;

type AttemptBucket = {
  failures: number;
  windowStart: number;
};

const attempts = new Map<string, AttemptBucket>();

export type AuthAttempt =
  | { readonly kind: "unconfigured"; readonly location: string }
  | { readonly kind: "rejected"; readonly location: string }
  | { readonly kind: "accepted"; readonly location: string; readonly cookie: SessionCookie };

export type AttemptInput = {
  readonly password: string;
  readonly handle?: string | null;
  readonly identifier?: string | null;
  readonly next: string | null;
  readonly forwardedFor: string | null;
  readonly realIp: string | null;
  readonly userAgent?: string | null;
  readonly nowMs?: number;
};

function readIdentifier(input: AttemptInput): string {
  const identifier = normalizeIdentifier(input.identifier ?? "");
  if (identifier) return identifier;
  return normalizeIdentifier(input.handle ?? "") ?? "";
}

function isOwnerIdentifier(identifier: string): boolean {
  if (identifier.length === 0) return true;
  const lowered = identifier.toLowerCase();
  return lowered === ownerHandle || lowered === ownerEmail;
}

export function clientAddress(forwardedFor: string | null, realIp: string | null): string {
  const forwarded = forwardedFor?.split(",")[0]?.trim();
  if (forwarded) return forwarded.slice(0, 200);
  const real = realIp?.trim();
  if (real) return real.slice(0, 200);
  return "unknown";
}

export function signInLimited(ip: string, now: number): boolean {
  const bucket = attempts.get(ip);
  if (!bucket) return false;
  if (now - bucket.windowStart >= attemptWindowMs) return false;
  return bucket.failures >= attemptLimit;
}

export function recordSignInFailure(ip: string, now: number) {
  if (attempts.size >= attemptMapLimit) attempts.clear();
  const bucket = attempts.get(ip);
  if (!bucket || now - bucket.windowStart >= attemptWindowMs) {
    attempts.set(ip, { failures: 1, windowStart: now });
    return;
  }
  bucket.failures += 1;
}

export function signInDelay(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function cookieDomainFromEnv(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const parsed = parseCookieDomain(readEnvValue(env, "SNICOL_AUTH_COOKIE_DOMAIN"));
  if (!parsed.ok) return undefined;
  return parsed.domain;
}

/**
 * Preview hosts are `*.vercel.app`, so a `Domain=.snicol.com` attribute is discarded by the browser.
 * Production and local development keep the configured domain.
 */
export function sessionCookieDomain(env: NodeJS.ProcessEnv, configured: string | undefined): string | undefined {
  if (env.VERCEL_ENV === "preview") return undefined;
  return configured;
}

export function clearSessionCookie(env: NodeJS.ProcessEnv = process.env): SessionCookie {
  return {
    name: sessionCookieName,
    value: "",
    options: sessionCookieOptions(0, sessionCookieDomain(env, cookieDomainFromEnv(env))),
  };
}

export async function authenticate(input: AttemptInput): Promise<AuthAttempt> {
  const nextPath = safeNextPath(input.next);
  const config = readAuthConfig();
  if (!config.ok) {
    return { kind: "unconfigured", location: loginRedirect(nextPath, "unconfigured") };
  }

  const now = input.nowMs ?? Date.now();
  const ip = clientAddress(input.forwardedFor, input.realIp);
  if (signInLimited(ip, now)) {
    await signInDelay(failureDelayMs);
    return { kind: "rejected", location: loginRedirect(nextPath, "invalid") };
  }

  const identifier = readIdentifier(input);
  const lookedUp = identifier.length > 0 ? await storeLookupUser({ identifier }) : undefined;
  const ownerAttempt = isOwnerIdentifier(identifier) || lookedUp?.role === "owner";

  if (!ownerAttempt && identifier.length > 0 && !identifierLooksLikeEmail(identifier) && !normalizeHandle(identifier)) {
    recordSignInFailure(ip, now);
    await signInDelay(failureDelayMs);
    return { kind: "rejected", location: loginRedirect(nextPath, "invalid") };
  }

  if (ownerAttempt) {
    const envMatches = await verifyPassword(input.password, config.config.passwordHash);
    const dbHashText = postgresAuthConfigured() ? await readOwnerPasswordHash(ownerHandle) : undefined;
    const dbHash = dbHashText ? parsePasswordHash(dbHashText) : undefined;
    const dbMatches = dbHash ? await verifyPassword(input.password, dbHash) : false;
    if (!envMatches && !dbMatches) {
      recordSignInFailure(ip, now);
      await signInDelay(failureDelayMs);
      return { kind: "rejected", location: loginRedirect(nextPath, "invalid") };
    }
    clearSignInFailures(ip);
    return issueAcceptedSession({
      handle: ownerHandle,
      nextPath,
      userAgent: input.userAgent,
      nowMs: now,
      config: config.config,
    });
  }

  const member = await storeVerifyPassword({ identifier, password: input.password });
  if (!member || member.role !== "member") {
    recordSignInFailure(ip, now);
    await signInDelay(failureDelayMs);
    return { kind: "rejected", location: loginRedirect(nextPath, "invalid") };
  }

  clearSignInFailures(ip);
  const accepted = await issueAcceptedSession({
    handle: member.handle,
    nextPath: memberDestination(nextPath),
    userAgent: input.userAgent,
    nowMs: now,
    config: config.config,
    allowLegacyCookie: false,
  });
  if (!accepted.cookie.value) {
    return { kind: "rejected", location: loginRedirect(nextPath, "invalid") };
  }
  return accepted;
}

function memberDestination(nextPath: string): string {
  if (nextPath === "/admin" || nextPath.startsWith("/admin/")) return "/account/security";
  return nextPath;
}

export async function issueAcceptedSession(input: {
  readonly handle?: string;
  readonly nextPath: string;
  readonly userAgent?: string | null;
  readonly nowMs: number;
  readonly config: { readonly secret: Uint8Array; readonly cookieDomain: string | undefined };
  readonly allowLegacyCookie?: boolean;
}): Promise<Extract<AuthAttempt, { kind: "accepted" }>> {
  const issued = await issueDbSession({ handle: input.handle, userAgent: input.userAgent, nowMs: input.nowMs });
  const allowLegacy = input.allowLegacyCookie !== false && (input.handle ?? ownerHandle) === ownerHandle;
  return {
    kind: "accepted",
    location: input.nextPath,
    cookie: {
      name: sessionCookieName,
      value: issued?.token ?? (allowLegacy ? signSession(input.config.secret, input.nowMs) : ""),
      options: sessionCookieOptions(
        issued || allowLegacy ? sessionMaxAgeSeconds : 0,
        sessionCookieDomain(process.env, input.config.cookieDomain),
      ),
    },
  };
}

export function clearSignInFailures(ip: string) {
  attempts.delete(ip);
}

/** Payload's default token cookie. Clearing it here keeps one sign-out for both sessions. */
const payloadTokenCookie = "payload-token";

function clearPayloadSessionCookie(env: NodeJS.ProcessEnv = process.env): string {
  const parts = [`${payloadTokenCookie}=`, "Max-Age=0", "Path=/", "HttpOnly", "SameSite=Lax"];
  if (env.NODE_ENV === "production") parts.push("Secure");
  const domain = sessionCookieDomain(env, cookieDomainFromEnv(env));
  if (domain) parts.push(`Domain=${domain}`);
  return parts.join("; ");
}

export async function logoutResponse(request: Request): Promise<Response> {
  await revokeDbSession({ token: cookieValue(request.headers.get("cookie"), sessionCookieName) });
  const location = new URL("/login", request.url);
  const headers = new Headers();
  headers.set("Location", `${location.pathname}${location.search}`);
  headers.append("Set-Cookie", serializeSessionCookie(clearSessionCookie()));
  headers.append("Set-Cookie", clearPayloadSessionCookie());
  const domain = sessionCookieDomain(process.env, cookieDomainFromEnv());
  if (domain) {
    headers.append(
      "Set-Cookie",
      [`${payloadTokenCookie}=`, "Max-Age=0", "Path=/", "HttpOnly", "SameSite=Lax", process.env.NODE_ENV === "production" ? "Secure" : ""]
        .filter((part) => part.length > 0)
        .join("; "),
    );
  }
  return new Response(null, {
    status: 303,
    headers,
  });
}
