import type { Payload } from "payload";
import type { ApiKeyScope } from "./api-key";
import { isApiKeyPermissions, type ApiKeyPermissionCollection, type ApiKeyPermissionOperation } from "./api-key-permissions";
import { publishedMediaIds } from "./published-media";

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

export type ApiKeyPrincipal = { readonly kind: "api-key" };

export function isApiKeyPrincipal(user: unknown): user is ApiKeyPrincipal {
  if (typeof user !== "object" || user === null || !("kind" in user)) return false;
  return user.kind === "api-key";
}

export function apiKeyAllows(user: unknown, scope: ApiKeyScope): boolean {
  if (!isApiKeyPrincipal(user) || !("scopes" in user) || !Array.isArray(user.scopes)) return false;
  return user.scopes.some((item) => item === scope);
}

export function apiKeyPermits(user: unknown, collection: ApiKeyPermissionCollection, operation: ApiKeyPermissionOperation): boolean {
  if (!isApiKeyPrincipal(user) || !("permissions" in user) || !isApiKeyPermissions(user.permissions)) return false;
  if (!apiKeyAllows(user, collection)) return false;
  return user.permissions[collection][operation];
}

export type AccessPrincipal = { readonly kind: "admin" } | { readonly kind: "api-key" } | { readonly kind: "none" };

/** An API key wins over any roles on the same object, so a key cannot become an admin by carrying a role. */
export function accessPrincipal(user: unknown): AccessPrincipal {
  if (isApiKeyPrincipal(user)) return { kind: "api-key" };
  if (adminOnly(user)) return { kind: "admin" };
  return { kind: "none" };
}

function memberGrant(user: unknown, section: string): boolean {
  if (typeof user !== "object" || user === null) return false;
  if (!("authRole" in user) || user.authRole !== "member") return false;
  if (!("grants" in user) || !Array.isArray(user.grants)) return false;
  return user.grants.some((item) => item === section);
}

export function notesCreateAccess(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return apiKeyAllows(user, "note");
  return accessPrincipal(user).kind === "admin" || memberGrant(user, "notes");
}

export function notesReadAccess(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return apiKeyPermits(user, "note", "read");
  return accessPrincipal(user).kind === "admin" || memberGrant(user, "notes");
}

export function notesUpdateAccess(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return apiKeyPermits(user, "note", "update");
  return accessPrincipal(user).kind === "admin" || memberGrant(user, "notes");
}

export function notesDeleteAccess(user: unknown): boolean {
  return !isApiKeyPrincipal(user) && accessPrincipal(user).kind === "admin";
}

export function journalCreateAccess(user: unknown): boolean {
  const kind = accessPrincipal(user).kind;
  switch (kind) {
    case "admin":
      return true;
    case "api-key":
      return apiKeyAllows(user, "journal");
    case "none":
      return memberGrant(user, "journal");
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}

export function journalAdminAccess(user: unknown): boolean {
  return accessPrincipal(user).kind === "admin";
}

export function journalReadAccess(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return apiKeyPermits(user, "journal", "read");
  return accessPrincipal(user).kind === "admin" || memberGrant(user, "journal");
}

export function journalUpdateAccess(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return apiKeyPermits(user, "journal", "update");
  return accessPrincipal(user).kind === "admin" || memberGrant(user, "journal");
}

export async function mediaReadAccess(args: {
  readonly isReadingStaticFile?: boolean;
  readonly req: { readonly payload?: Payload; readonly user?: unknown };
}): Promise<true | false | { readonly id: { readonly in: number[] } }> {
  if (isApiKeyPrincipal(args.req.user)) return false;
  if (hasContentRole(args.req.user, contentRoles)) return true;
  if (args.isReadingStaticFile !== true || !args.req.payload) return false;
  // A bare true skips the file lookup. The blob handler then reads media
  // without the static-file flag and the anonymous request fails. A Where
  // loads the file, including its storage prefix. The Where is the published
  // post media set, so an unreferenced file or a notes, journal, or draft
  // file does not match and Payload returns 403.
  const ids = await publishedMediaIds(args.req.payload);
  if (ids.length === 0) return false;
  return { id: { in: ids } };
}

export function postsReadAccess(user: unknown): true | false | { _status: { equals: "published" } } {
  if (isApiKeyPrincipal(user)) return apiKeyPermits(user, "blog", "read");
  if (hasContentRole(user, contentRoles)) return true;
  return { _status: { equals: "published" } };
}

/** Post create and media create. An API key needs the blog scope. Media update needs the blog scope and blog update. */
export function canEditPosts(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return apiKeyAllows(user, "blog");
  return hasContentRole(user, ["admin", "editor"]);
}

export function canUpdatePosts(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return apiKeyPermits(user, "blog", "update");
  return hasContentRole(user, ["admin", "editor"]);
}

export function canDeletePosts(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return false;
  return hasContentRole(user, ["admin"]);
}

export function canReadVersions(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return false;
  return hasContentRole(user, contentRoles);
}

/** Public Now reads stay open. Updates follow the same blog write rules as Posts. */
export function nowReadAccess(): true {
  return true;
}

export function nowUpdateAccess(user: unknown): boolean {
  return canUpdatePosts(user);
}

/** Public Uses reads stay open. Updates follow the same blog write rules as Posts. */
export function usesReadAccess(): true {
  return true;
}

export function usesUpdateAccess(user: unknown): boolean {
  return canUpdatePosts(user);
}

/** Public Resume reads stay open. Updates follow the same blog write rules as Posts. */
export function resumeReadAccess(): true {
  return true;
}

export function resumeUpdateAccess(user: unknown): boolean {
  return canUpdatePosts(user);
}

/** Public TIL reads see published notes only. Writes follow Posts. */
export function tilReadAccess(user: unknown): true | false | { _status: { equals: "published" } } {
  return postsReadAccess(user);
}

/** Public project reads see published projects only. Writes follow Posts. */
export function projectsReadAccess(user: unknown): true | false | { _status: { equals: "published" } } {
  return postsReadAccess(user);
}

/** Public page reads see published pages only. Writes follow Posts. */
export function pagesReadAccess(user: unknown): true | false | { _status: { equals: "published" } } {
  return postsReadAccess(user);
}

export function adminOnly(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return false;
  return hasContentRole(user, ["admin"]);
}

export function canAccessAdmin(user: unknown): boolean {
  if (isApiKeyPrincipal(user)) return false;
  if (typeof user === "object" && user !== null && "authRole" in user && user.authRole === "member") {
    return memberGrant(user, "cms");
  }
  return hasContentRole(user, contentRoles);
}

export function usersReadAccess(
  user: unknown,
): boolean | { id: { equals: string | number } } {
  if (isApiKeyPrincipal(user)) return false;
  if (adminOnly(user)) return true;
  if (!hasContentRole(user, contentRoles)) return false;
  if (typeof user !== "object" || user === null || !("id" in user)) return false;
  const { id } = user;
  if (typeof id !== "string" && typeof id !== "number") return false;
  return { id: { equals: id } };
}
