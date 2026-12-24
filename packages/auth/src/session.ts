export const sessionCookieName = "snicol_session";
export const sessionMaxAgeSeconds = 7 * 24 * 60 * 60;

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
