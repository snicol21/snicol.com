import { createHmac, timingSafeEqual } from "node:crypto";

export const sessionCookieName = "snicol_session";
export const sessionMaxAgeSeconds = 7 * 24 * 60 * 60;
const clockSkewSeconds = 300;

export type Session = {
  readonly subject: string;
  readonly expiresAt: number;
  readonly userId?: string;
  readonly role?: "owner" | "member";
  readonly grants?: readonly string[];
  readonly sessionId?: string;
};

export type SessionCookieOptions = {
  readonly httpOnly: true;
  readonly secure: boolean;
  readonly sameSite: "lax";
  readonly path: "/";
  readonly maxAge: number;
  readonly domain?: string;
};

export type SessionCookie = {
  readonly name: typeof sessionCookieName;
  readonly value: string;
  readonly options: SessionCookieOptions;
};

type SessionBody = {
  readonly v: 1;
  readonly sub: "spencer";
  readonly exp: number;
};

function isSessionBody(value: unknown): value is SessionBody {
  if (typeof value !== "object" || value === null) return false;
  const record = new Map(Object.entries(value));
  return record.get("v") === 1 && record.get("sub") === "spencer" && Number.isInteger(record.get("exp"));
}

export function sessionCookieOptions(maxAge: number, domain: string | undefined): SessionCookieOptions {
  const options: SessionCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  };
  if (domain) return { ...options, domain };
  return options;
}

export function serializeSessionCookie(cookie: SessionCookie): string {
  const parts = [
    `${cookie.name}=${cookie.value}`,
    `Max-Age=${cookie.options.maxAge}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (cookie.options.secure) parts.push("Secure");
  if (cookie.options.domain) parts.push(`Domain=${cookie.options.domain}`);
  return parts.join("; ");
}

export function signSession(secret: Uint8Array, nowMs: number): string {
  const exp = Math.floor(nowMs / 1000) + sessionMaxAgeSeconds;
  const payload = Buffer.from(JSON.stringify({ v: 1, sub: "spencer", exp }), "utf8").toString("base64url");
  const mac = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

export function readSession(secret: Uint8Array, token: string | undefined, nowMs: number): Session | undefined {
  if (!token) return undefined;
  const parts = token.split(".");
  if (parts.length !== 2) return undefined;
  const [payload, mac] = parts;
  if (!payload || !mac) return undefined;
  const expected = createHmac("sha256", secret).update(payload).digest();
  const actual = Buffer.from(mac, "base64url");
  if (actual.length !== expected.length) return undefined;
  if (!timingSafeEqual(actual, expected)) return undefined;

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return undefined;
  }
  if (!isSessionBody(parsed)) return undefined;
  const nowSeconds = Math.floor(nowMs / 1000);
  if (parsed.exp <= nowSeconds) return undefined;
  if (parsed.exp > nowSeconds + sessionMaxAgeSeconds + clockSkewSeconds) return undefined;
  return {
    subject: "spencer",
    expiresAt: parsed.exp,
    role: "owner",
    grants: ["notes", "journal", "cms", "admin"],
  };
}
