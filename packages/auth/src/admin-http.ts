import { isOwnerSession } from "./grants";
import { remoteAdminRequest } from "./internal-auth";
import {
  createAdminMember,
  listAdminUsers,
  revokeAdminUserSessions,
  updateAdminUser,
} from "./postgres-admin";
import { postgresAuthConfigured } from "./postgres-sessions";
import { sessionFromRequest } from "./account-http";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: privateHeaders });
}

function unauthorized(): Response {
  return json({ error: "unauthorized" }, 401);
}

function forbidden(): Response {
  return json({ error: "forbidden" }, 403);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function readJson(request: Request): Promise<Record<string, unknown> | undefined> {
  try {
    const value: unknown = await request.json();
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

async function requireOwner(
  request: Request,
): Promise<{ readonly session: NonNullable<Awaited<ReturnType<typeof sessionFromRequest>>> } | { readonly error: Response }> {
  const session = await sessionFromRequest(request);
  if (!session) return { error: unauthorized() };
  if (!isOwnerSession(session)) return { error: forbidden() };
  return { session };
}

async function localOrRemote(body: Record<string, unknown>, local: () => Promise<Response>): Promise<Response> {
  if (postgresAuthConfigured()) return local();
  const remote = await remoteAdminRequest(body);
  if (!remote) return json({ error: "unavailable" }, 503);
  return json(remote.payload ?? { error: "unavailable" }, remote.status);
}

export async function listAdminUsersResponse(request: Request): Promise<Response> {
  const owner = await requireOwner(request);
  if ("error" in owner) return owner.error;
  return localOrRemote({ op: "list-users" }, async () => {
    const users = await listAdminUsers();
    if (!users) return json({ error: "unavailable" }, 503);
    return json({ users });
  });
}

export async function createAdminUserResponse(request: Request): Promise<Response> {
  const owner = await requireOwner(request);
  if ("error" in owner) return owner.error;
  const body = await readJson(request);
  if (!body) return json({ error: "invalid" }, 400);
  const payload = {
    op: "create-user",
    handle: body.handle,
    display_name: body.display_name ?? body.displayName,
    email: body.email,
    password: body.password,
    grants: body.grants,
    grantedBy: owner.session.userId,
  };
  return localOrRemote(payload, async () => {
    const created = await createAdminMember({
      handle: payload.handle,
      displayName: payload.display_name,
      email: payload.email,
      password: payload.password,
      grants: payload.grants,
      grantedBy: owner.session.userId,
    });
    if (!created.ok) return json({ error: created.error }, created.status);
    return json({ user: created.user }, 201);
  });
}

export async function updateAdminUserResponse(request: Request, id: string): Promise<Response> {
  const owner = await requireOwner(request);
  if ("error" in owner) return owner.error;
  const body = await readJson(request);
  if (!body) return json({ error: "invalid" }, 400);
  const payload = {
    op: "update-user",
    id,
    display_name: body.display_name ?? body.displayName,
    email: body.email,
    active: body.active,
    password: body.password,
    grants: body.grants,
    actorId: owner.session.userId,
    grantedBy: owner.session.userId,
  };
  return localOrRemote(payload, async () => {
    const updated = await updateAdminUser({
      id,
      displayName: payload.display_name,
      email: payload.email,
      active: payload.active,
      password: payload.password,
      grants: payload.grants,
      actorId: owner.session.userId,
      grantedBy: owner.session.userId,
    });
    if (!updated.ok) return json({ error: updated.error }, updated.status);
    return json({ user: updated.user });
  });
}

export async function revokeAdminUserSessionsResponse(request: Request, id: string): Promise<Response> {
  const owner = await requireOwner(request);
  if ("error" in owner) return owner.error;
  return localOrRemote({ op: "revoke-sessions", id }, async () => {
    const revoked = await revokeAdminUserSessions(id);
    if (!revoked.ok) return json({ error: revoked.error }, revoked.status);
    return json({ ok: true, revoked: revoked.revoked });
  });
}
