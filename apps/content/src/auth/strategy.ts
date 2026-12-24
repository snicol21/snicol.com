import { verifiedSession } from "@snicol/auth/session";
import type { AuthStrategy, Payload } from "payload";
import { identityFromSession } from "../identity";

export async function userForSession(payload: Payload, cookieHeader: string | null) {
  const session = await verifiedSession({ cookieHeader });
  if (!session) return null;
  const identity = identityFromSession(session);
  const existing = await payload.find({
    collection: "users",
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: { sub: { equals: identity.sub } },
  });
  const current = existing.docs[0];
  const data = {
    email: identity.email,
    name: identity.name,
    roles: [...identity.roles],
  };
  if (!current) {
    return payload.create({
      collection: "users",
      overrideAccess: true,
      data: { ...data, sub: identity.sub },
    });
  }
  const roles = current.roles ?? [];
  const same =
    current.email === identity.email &&
    current.name === identity.name &&
    roles.length === identity.roles.length &&
    identity.roles.every((role) => roles.includes(role));
  if (same) return current;
  return payload.update({
    collection: "users",
    id: current.id,
    overrideAccess: true,
    data,
  });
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
