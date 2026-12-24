import { internalAuthAllowed, internalAuthDenied, tokenHashFromCookie } from "@snicol/auth/internal-auth";
import { isDbSessionToken } from "@snicol/auth/db-session";
import {
  deleteCredentialForUser,
  insertPasskey,
  listAccountSessions,
  listPasskeys,
  lookupAuthUserById,
  lookupAuthUserByIdentifier,
  lookupPasskeyByCredentialId,
  lookupTotp,
  replaceTotp,
  revokeOtherAccountSessions,
  touchTotp,
  updatePasskeyUse,
} from "@snicol/auth/postgres-credentials";
import {
  createPostgresSession,
  lookupPostgresSession,
  revokePostgresSession,
} from "@snicol/auth/postgres-sessions";
import {
  createAdminMember,
  listAdminUsers,
  revokeAdminUserSessions,
  updateAdminUser,
  verifyUserPassword,
} from "@snicol/auth/postgres-admin";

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

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export async function credentialsInternal(request: Request): Promise<Response> {
  if (!internalAuthAllowed(request)) return internalAuthDenied();
  const body = await readBody(request);
  const op = text(body?.op);
  if (!op) return json({ error: "invalid" }, 400);

  if (op === "lookup-user") {
    const userId = text(body?.userId);
    const identifier = text(body?.identifier) ?? text(body?.handle);
    const user = userId
      ? await lookupAuthUserById(userId)
      : identifier
        ? await lookupAuthUserByIdentifier(identifier)
        : undefined;
    if (!user) return json({ error: "missing" }, 404);
    return json(user);
  }
  if (op === "list-passkeys") {
    const userId = text(body?.userId);
    if (!userId) return json({ error: "invalid" }, 400);
    return json({ passkeys: await listPasskeys(userId) });
  }
  if (op === "lookup-passkey") {
    const credentialId = text(body?.credentialId);
    if (!credentialId) return json({ error: "invalid" }, 400);
    const passkey = await lookupPasskeyByCredentialId(credentialId);
    if (!passkey) return json({ error: "missing" }, 404);
    return json(passkey);
  }
  if (op === "insert-passkey") {
    const userId = text(body?.userId);
    const credentialId = text(body?.credentialId);
    const publicKey = text(body?.publicKey);
    const label = text(body?.label) ?? "Passkey";
    const counter = typeof body?.counter === "number" ? body.counter : 0;
    const transports = Array.isArray(body?.transports)
      ? body.transports.filter((item): item is string => typeof item === "string")
      : [];
    if (!userId || !credentialId || !publicKey) return json({ error: "invalid" }, 400);
    const stored = await insertPasskey({ userId, credentialId, publicKey, counter, transports, label });
    if (!stored) return json({ error: "unavailable" }, 503);
    return json(stored);
  }
  if (op === "update-passkey") {
    const id = text(body?.id);
    const counter = typeof body?.counter === "number" ? body.counter : undefined;
    if (!id || counter === undefined) return json({ error: "invalid" }, 400);
    return json({ ok: await updatePasskeyUse({ id, counter }) });
  }
  if (op === "lookup-totp") {
    const userId = text(body?.userId);
    if (!userId) return json({ error: "invalid" }, 400);
    const totp = await lookupTotp(userId);
    if (!totp) return json({ error: "missing" }, 404);
    return json(totp);
  }
  if (op === "replace-totp") {
    const userId = text(body?.userId);
    const secretEncrypted = text(body?.secretEncrypted);
    if (!userId || !secretEncrypted) return json({ error: "invalid" }, 400);
    const stored = await replaceTotp({ userId, secretEncrypted });
    if (!stored) return json({ error: "unavailable" }, 503);
    return json(stored);
  }
  if (op === "touch-totp") {
    const id = text(body?.id);
    if (!id) return json({ error: "invalid" }, 400);
    await touchTotp(id);
    return json({ ok: true });
  }
  if (op === "delete-credential") {
    const userId = text(body?.userId);
    const credentialRowId = text(body?.credentialRowId);
    if (!userId || !credentialRowId) return json({ error: "invalid" }, 400);
    return json({ ok: await deleteCredentialForUser({ userId, credentialRowId }) });
  }
  if (op === "list-sessions") {
    const userId = text(body?.userId);
    if (!userId) return json({ error: "invalid" }, 400);
    const currentSessionId = text(body?.currentSessionId);
    return json({ sessions: await listAccountSessions({ userId, currentSessionId }) });
  }
  if (op === "revoke-others") {
    const userId = text(body?.userId);
    if (!userId) return json({ error: "invalid" }, 400);
    const currentSessionId = text(body?.currentSessionId);
    return json({ revoked: await revokeOtherAccountSessions({ userId, currentSessionId }) });
  }
  if (op === "verify-password") {
    const identifier = text(body?.identifier) ?? text(body?.handle);
    const password = typeof body?.password === "string" ? body.password : "";
    if (!identifier || password.length === 0) return json({ error: "invalid" }, 400);
    const verified = await verifyUserPassword({ identifier, password });
    if (!verified) return json({ ok: false }, 401);
    return json({ ok: true, handle: verified.handle, role: verified.role });
  }
  return json({ error: "invalid" }, 400);
}

export async function adminInternal(request: Request): Promise<Response> {
  if (!internalAuthAllowed(request)) return internalAuthDenied();
  const body = await readBody(request);
  const op = text(body?.op);
  if (!op) return json({ error: "invalid" }, 400);

  if (op === "list-users") {
    const users = await listAdminUsers();
    if (!users) return json({ error: "unavailable" }, 503);
    return json({ users });
  }
  if (op === "create-user") {
    const created = await createAdminMember({
      handle: body?.handle,
      displayName: body?.display_name ?? body?.displayName,
      email: body?.email,
      password: body?.password,
      grants: body?.grants,
      grantedBy: text(body?.grantedBy),
    });
    if (!created.ok) return json({ error: created.error }, created.status);
    return json({ user: created.user }, 201);
  }
  if (op === "update-user") {
    const updated = await updateAdminUser({
      id: body?.id,
      displayName: body?.display_name ?? body?.displayName,
      email: body?.email,
      active: body?.active,
      password: body?.password,
      grants: body?.grants,
      actorId: text(body?.actorId),
      grantedBy: text(body?.grantedBy),
    });
    if (!updated.ok) return json({ error: updated.error }, updated.status);
    return json({ user: updated.user });
  }
  if (op === "revoke-sessions") {
    const revoked = await revokeAdminUserSessions(body?.id);
    if (!revoked.ok) return json({ error: revoked.error }, revoked.status);
    return json({ ok: true, revoked: revoked.revoked });
  }
  return json({ error: "invalid" }, 400);
}
