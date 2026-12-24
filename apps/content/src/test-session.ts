import { createPostgresSession } from "../../../packages/auth/src/postgres-sessions";
import { sessionCookieName } from "../../../packages/auth/src/session";

export async function ownerSessionToken(): Promise<string> {
  const issued = await createPostgresSession({ nowMs: Date.now() });
  if (!issued) throw new Error("could not issue an owner session");
  return issued.token;
}

export async function ownerSessionCookie(): Promise<string> {
  return `${sessionCookieName}=${await ownerSessionToken()}`;
}
