import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readAuthConfig } from "./config";
import { loginRedirect, safeNextPath } from "./next-path";
import { readSession, sessionCookieName, type Session } from "./session";

export async function requireSession(nextPath: string): Promise<Session> {
  const destination = loginRedirect(safeNextPath(nextPath));
  const config = readAuthConfig();
  if (!config.ok) redirect(destination);
  const token = (await cookies()).get(sessionCookieName)?.value;
  const session = readSession(config.config.secret, token, Date.now());
  if (!session) redirect(destination);
  return session;
}
