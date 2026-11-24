import type { Session } from "@snicol/auth/session";
import type { ContentRole } from "./access";

export type ContentIdentity = {
  readonly sub: "spencer";
  readonly email: "spencer@snicol.com";
  readonly name: "Spencer Nicol";
  readonly roles: readonly [ContentRole & "admin"];
};

export function identityFromSession(session: Session): ContentIdentity {
  if (session.subject === "spencer") {
    return {
      sub: "spencer",
      email: "spencer@snicol.com",
      name: "Spencer Nicol",
      roles: ["admin"],
    };
  }
  const unknown: never = session.subject;
  throw new Error(`Unknown session subject: ${String(unknown)}`);
}
