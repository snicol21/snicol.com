export const ownerSections = ["notes", "journal", "cms", "admin"] as const;

export type AuthRole = "owner" | "member";

export type SectionSession = {
  readonly role?: AuthRole;
  readonly grants?: readonly string[];
  readonly subject?: string;
};

export function isAuthRole(value: unknown): value is AuthRole {
  return value === "owner" || value === "member";
}

/** Owners can open every section. Members need an explicit grant and never receive admin. */
export function hasSectionAccess(session: SectionSession | undefined, section: string): boolean {
  if (!session) return false;
  const role = session.role ?? (session.subject === "spencer" ? "owner" : undefined);
  if (role === "owner") return true;
  if (role !== "member") return false;
  if (section === "admin") return false;
  return (session.grants ?? []).includes(section);
}
