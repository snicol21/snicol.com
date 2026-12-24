export const ownerSections = ["notes", "journal", "cms", "admin"] as const;
export const memberGrantSections = ["notes", "journal", "cms"] as const;

export type AuthRole = "owner" | "member";
export type MemberGrantSection = (typeof memberGrantSections)[number];

export type SectionSession = {
  readonly role?: AuthRole;
  readonly grants?: readonly string[];
  readonly subject?: string;
};

export function isAuthRole(value: unknown): value is AuthRole {
  return value === "owner" || value === "member";
}

export function isMemberGrantSection(value: unknown): value is MemberGrantSection {
  return memberGrantSections.some((section) => section === value);
}

export function sessionRole(session: SectionSession | undefined): AuthRole | undefined {
  if (!session) return undefined;
  return session.role ?? (session.subject === "spencer" ? "owner" : undefined);
}

export function isOwnerSession(session: SectionSession | undefined): boolean {
  return sessionRole(session) === "owner";
}

/** Owners can open every section. Members need an explicit grant and never receive admin. */
export function hasSectionAccess(session: SectionSession | undefined, section: string): boolean {
  if (!session) return false;
  const role = sessionRole(session);
  if (role === "owner") return true;
  if (role !== "member") return false;
  if (section === "admin") return false;
  return (session.grants ?? []).includes(section);
}

export function parseMemberGrants(value: unknown): MemberGrantSection[] | undefined {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return undefined;
  const grants: MemberGrantSection[] = [];
  for (const item of value) {
    if (!isMemberGrantSection(item)) return undefined;
    if (!grants.includes(item)) grants.push(item);
  }
  return grants;
}

export function sectionForPath(pathname: string): "notes" | "journal" | "cms" | "admin" | undefined {
  if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/api/admin" || pathname.startsWith("/api/admin/")) {
    return "admin";
  }
  if (pathname === "/notes" || pathname.startsWith("/notes/") || pathname === "/cms/api/notes" || pathname.startsWith("/cms/api/notes/")) {
    return "notes";
  }
  if (
    pathname === "/journal" ||
    pathname.startsWith("/journal/") ||
    pathname === "/cms/api/journal" ||
    pathname.startsWith("/cms/api/journal/")
  ) {
    return "journal";
  }
  if (pathname === "/cms" || pathname.startsWith("/cms/")) return "cms";
  return undefined;
}
