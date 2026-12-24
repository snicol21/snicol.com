import { cookies } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { readAuthConfig } from "./config";
import { hasSectionAccess, isOwnerSession } from "./grants";
import { loginRedirect, safeNextPath } from "./next-path";
import { sessionCookieName, type Session } from "./session";
import { readAuthSession } from "./session-lookup";
import { verifiedSession } from "./verified-session";

export async function readCurrentSession(): Promise<Session | undefined> {
  const token = (await cookies()).get(sessionCookieName)?.value;
  const config = readAuthConfig();
  if (!config.ok) return undefined;
  return readAuthSession({
    secret: config.config.secret,
    token,
    nowMs: Date.now(),
  });
}

export async function requireSession(nextPath: string): Promise<Session> {
  const destination = loginRedirect(safeNextPath(nextPath));
  const session = await readCurrentSession();
  if (!session) redirect(destination);
  return session;
}

export async function readVerifiedSession(): Promise<Session | undefined> {
  const token = (await cookies()).get(sessionCookieName)?.value;
  return verifiedSession({ token });
}

export async function requireVerifiedSession(nextPath: string): Promise<Session> {
  const destination = loginRedirect(safeNextPath(nextPath));
  const session = await readVerifiedSession();
  if (!session) redirect(destination);
  return session;
}

export async function requireOwnerSession(nextPath: string): Promise<Session> {
  const session = await requireSession(nextPath);
  if (!isOwnerSession(session)) forbidden();
  return session;
}

export async function requireSectionSession(nextPath: string, section: string): Promise<Session> {
  const session = await requireVerifiedSession(nextPath);
  if (!hasSectionAccess(session, section)) forbidden();
  return session;
}
