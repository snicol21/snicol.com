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

export function mediaReadAccess(args: {
  readonly isReadingStaticFile?: boolean;
  readonly req: { readonly user?: unknown };
}): true | false | { readonly id: { readonly exists: true } } {
  if (hasContentRole(args.req.user, contentRoles)) return true;
  // A bare true skips the file lookup. The blob handler then reads media
  // without the static-file flag and the anonymous request fails. A Where
  // loads the file, including its storage prefix.
  if (args.isReadingStaticFile === true) return { id: { exists: true } };
  return false;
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
