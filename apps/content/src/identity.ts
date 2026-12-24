import type { Session } from "@snicol/auth/session";
import { hasSectionAccess, isOwnerSession } from "@snicol/auth/grants";
import type { ContentRole } from "./access";

export type ContentIdentity = {
  readonly sub: string;
  readonly email: string;
  readonly name: string;
  readonly roles: readonly ContentRole[];
  readonly authRole: "owner" | "member";
  readonly grants: readonly string[];
};

export function identityFromSession(session: Session): ContentIdentity {
  if (isOwnerSession(session) || session.subject === "spencer") {
    return {
      sub: "spencer",
      email: "spencer@snicol.com",
      name: "Spencer Nicol",
      roles: ["admin"],
      authRole: "owner",
      grants: ["notes", "journal", "cms", "admin"],
    };
  }
  if (session.role === "member") {
    const email = session.subject.includes("@") ? session.subject : `${session.subject}@members.snicol.com`;
    return {
      sub: session.subject,
      email,
      name: session.subject,
      roles: hasSectionAccess(session, "cms") ? ["editor"] : ["viewer"],
      authRole: "member",
      grants: session.grants ?? [],
    };
  }
  throw new Error(`Unknown session subject: ${session.subject}`);
}
