import { lookupAuthUserByEmail, lookupAuthUserById } from "@snicol/auth/postgres-credentials";
import { ownerEmail } from "@snicol/auth/db-session";
import { hasSectionAccess } from "@snicol/auth/grants";
import { verifiedSession } from "@snicol/auth/session";
import type { Session } from "@snicol/auth/session";
import type { AuthStrategy, Payload } from "payload";
import { identityFromSession, type ContentIdentity } from "../identity";

function emailsMatch(left: string | undefined, right: string | undefined): boolean {
  if (!left || !right) return false;
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

async function authUserForSession(session: Session) {
  if (session.userId) {
    const byId = await lookupAuthUserById(session.userId);
    if (byId) return byId;
  }
  if (session.subject.includes("@")) return lookupAuthUserByEmail(session.subject);
  if (session.role === "owner" || session.subject === "spencer") return lookupAuthUserByEmail(ownerEmail);
  return undefined;
}

function payloadEmail(identity: ContentIdentity, authEmail: string | null | undefined): string {
  if (authEmail && authEmail.includes("@")) return authEmail;
  return identity.email;
}

export async function userForSession(payload: Payload, cookieHeader: string | null) {
  const session = await verifiedSession({ cookieHeader });
  if (!session || !hasSectionAccess(session, "cms")) return null;
  const identity = identityFromSession(session);
  const authUser = await authUserForSession(session);
  const matchEmail = payloadEmail(identity, authUser?.email);
  const existing = await payload.find({
    collection: "users",
    depth: 0,
    limit: 100,
    overrideAccess: true,
    pagination: false,
  });
  const current =
    existing.docs.find((doc) => emailsMatch(typeof doc.email === "string" ? doc.email : undefined, matchEmail)) ??
    existing.docs.find((doc) => emailsMatch(typeof doc.email === "string" ? doc.email : undefined, identity.email)) ??
    existing.docs.find((doc) => doc.sub === identity.sub) ??
    (identity.authRole === "owner" ? existing.docs.find((doc) => doc.sub === "spencer") : undefined);
  const data = {
    email: current?.email && typeof current.email === "string" ? current.email : matchEmail,
    name: authUser?.displayName ?? identity.name,
    roles: [...identity.roles],
  };
  if (!current) {
    const created = await payload.create({
      collection: "users",
      overrideAccess: true,
      data: { ...data, email: matchEmail, sub: identity.sub },
    });
    return {
      ...created,
      authRole: identity.authRole,
      grants: identity.grants,
    };
  }
  const roles = current.roles ?? [];
  const same =
    current.email === data.email &&
    current.name === data.name &&
    roles.length === identity.roles.length &&
    identity.roles.every((role) => roles.includes(role));
  const user = same
    ? current
    : await payload.update({
        collection: "users",
        id: current.id,
        overrideAccess: true,
        data,
      });
  return {
    ...user,
    authRole: identity.authRole,
    grants: identity.grants,
  };
}

export const snicolSessionStrategy: AuthStrategy = {
  name: "snicol-session",
  authenticate: async ({ headers, payload }) => {
    const user = await userForSession(payload, headers.get("cookie"));
    if (!user) return { user: null };
    return {
      user: {
        ...user,
        collection: "users",
        _strategy: "snicol-session",
      },
    };
  },
};
