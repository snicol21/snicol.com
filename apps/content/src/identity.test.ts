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
  });
});
