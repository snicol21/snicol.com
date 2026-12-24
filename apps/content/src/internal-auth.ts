import { internalAuthAllowed, internalAuthDenied, tokenHashFromCookie } from "@snicol/auth/internal-auth";
import { isDbSessionToken } from "@snicol/auth/db-session";
import {
  createPostgresSession,
  lookupPostgresSession,
  revokePostgresSession,
} from "@snicol/auth/postgres-sessions";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: privateHeaders });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function readBody(request: Request): Promise<Record<string, unknown> | undefined> {
  try {
    const value: unknown = await request.json();
    if (!isRecord(value)) return undefined;
    return value;
  } catch {
    return undefined;
  }
}

export async function createInternalSession(request: Request): Promise<Response> {
  if (!internalAuthAllowed(request)) return internalAuthDenied();
  const body = await readBody(request);
  const handle = typeof body?.handle === "string" && body.handle.length > 0 ? body.handle : "spencer";
  const userAgent = typeof body?.userAgent === "string" ? body.userAgent : null;
  const issued = await createPostgresSession({ handle, userAgent, nowMs: Date.now() });
  if (!issued) return json({ error: "unavailable" }, 503);
  return json({ token: issued.token, expiresAt: issued.expiresAt, session: issued.session });
}

export async function verifyInternalSession(request: Request): Promise<Response> {
  if (!internalAuthAllowed(request)) return internalAuthDenied();
  const body = await readBody(request);
  const token = typeof body?.token === "string" ? body.token : undefined;
  if (!token || !isDbSessionToken(token)) return json({ error: "invalid" }, 401);
  const tokenHash = tokenHashFromCookie(token);
  if (!tokenHash) return json({ error: "invalid" }, 401);
  const session = await lookupPostgresSession(tokenHash, Date.now());
  if (!session) return json({ error: "invalid" }, 401);
  return json(session);
}

export async function revokeInternalSession(request: Request): Promise<Response> {
  if (!internalAuthAllowed(request)) return internalAuthDenied();
  const body = await readBody(request);
  const token = typeof body?.token === "string" ? body.token : undefined;
  if (!token || !isDbSessionToken(token)) return new Response(null, { status: 204, headers: privateHeaders });
  const tokenHash = tokenHashFromCookie(token);
  if (tokenHash) await revokePostgresSession(tokenHash);
  return new Response(null, { status: 204, headers: privateHeaders });
}
