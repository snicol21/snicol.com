export const contentRoles = ["admin", "editor", "viewer"] as const;

export type ContentRole = (typeof contentRoles)[number];

export function isContentRole(value: unknown): value is ContentRole {
  return contentRoles.some((role) => role === value);
}

function rolesOf(user: unknown): readonly ContentRole[] {
  if (typeof user !== "object" || user === null || !("roles" in user)) return [];
  const { roles } = user;
  if (!Array.isArray(roles)) return [];
  return roles.filter(isContentRole);
}

export function hasContentRole(user: unknown, allowed: readonly ContentRole[]): boolean {
  const roles = rolesOf(user);
  return allowed.some((role) => roles.includes(role));
}

export function postsReadAccess(user: unknown): true | { _status: { equals: "published" } } {
  if (hasContentRole(user, contentRoles)) return true;
  return { _status: { equals: "published" } };
}

export function canEditPosts(user: unknown): boolean {
  return hasContentRole(user, ["admin", "editor"]);
}

export function canDeletePosts(user: unknown): boolean {
  return hasContentRole(user, ["admin"]);
}

export function canReadVersions(user: unknown): boolean {
  return hasContentRole(user, contentRoles);
}

export function adminOnly(user: unknown): boolean {
  return hasContentRole(user, ["admin"]);
}

export function usersReadAccess(
  user: unknown,
): boolean | { id: { equals: string | number } } {
  if (adminOnly(user)) return true;
  if (!hasContentRole(user, contentRoles)) return false;
  if (typeof user !== "object" || user === null || !("id" in user)) return false;
  const { id } = user;
  if (typeof id !== "string" && typeof id !== "number") return false;
  return { id: { equals: id } };
}
