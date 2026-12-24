import assert from "node:assert/strict";
import { test } from "node:test";
import type { Session } from "@snicol/auth/session";
import { identityFromSession } from "./identity";

test("Spencer's session maps to the admin role", () => {
  const session: Session = { subject: "spencer", expiresAt: 1 };
  assert.deepEqual(identityFromSession(session), {
    sub: "spencer",
    email: "spencer@snicol.com",
    name: "Spencer Nicol",
    roles: ["admin"],
    authRole: "owner",
    grants: ["notes", "journal", "cms", "admin"],
  });
});

test("a member session maps to grants and never to admin", () => {
  const session: Session = {
    subject: "alex",
    expiresAt: 1,
    role: "member",
    grants: ["notes"],
  };
  assert.deepEqual(identityFromSession(session), {
    sub: "alex",
    email: "alex@members.snicol.com",
    name: "alex",
    roles: ["viewer"],
    authRole: "member",
    grants: ["notes"],
  });
});
