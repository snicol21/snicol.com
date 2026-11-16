import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readAuthConfig } from "./config";
import { loginRedirect, safeNextPath } from "./next-path";
import { readSession, sessionCookieName, type Session } from "./session";

export async function readCurrentSession(): Promise<Session | undefined> {
  const token = (await cookies()).get(sessionCookieName)?.value;
  const config = readAuthConfig();
  if (!config.ok) return undefined;
  return readSession(config.config.secret, token, Date.now());
}

export async function requireSession(nextPath: string): Promise<Session> {
  const destination = loginRedirect(safeNextPath(nextPath));
  const session = await readCurrentSession();
  if (!session) redirect(destination);
  return session;
}
