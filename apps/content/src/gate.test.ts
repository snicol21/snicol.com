import assert from "node:assert/strict";
import { test } from "node:test";
import { signSession } from "../../../packages/auth/src/session";
import { contentRequestDecision } from "./gate";

const secretHex = "cd".repeat(32);

test("cms api stays open to the access rules and the admin redirects when signed out", () => {
  const env = { ...process.env, SNICOL_AUTH_SECRET: secretHex };
  const nowMs = Date.now();
  assert.deepEqual(contentRequestDecision({ pathname: "/cms/api/posts", token: undefined, nowMs, env }), {
    kind: "allow",
  });
  assert.deepEqual(contentRequestDecision({ pathname: "/cms", token: undefined, nowMs, env }), {
    kind: "redirect",
    location: "/login?next=%2Fcms",
  });
  assert.deepEqual(contentRequestDecision({ pathname: "/journal", token: undefined, nowMs, env }), {
    kind: "redirect",
    location: "/login?next=%2Fjournal",
  });
  assert.deepEqual(contentRequestDecision({ pathname: "/notes", token: undefined, nowMs, env }), {
    kind: "redirect",
    location: "/login?next=%2Fnotes",
  });
  const token = signSession(Buffer.from(secretHex, "hex"), nowMs);
  assert.deepEqual(contentRequestDecision({ pathname: "/cms", token, nowMs, env }), { kind: "allow" });
  assert.deepEqual(contentRequestDecision({ pathname: "/blog", token: undefined, nowMs, env }), { kind: "allow" });
  for (const pathname of ["/cms/login", "/cms/logout", "/cms/create-first-user", "/cms/forgot", "/cms/reset/token"]) {
    assert.deepEqual(contentRequestDecision({ pathname, token: undefined, nowMs, env }), {
      kind: "redirect",
      location: "/login?next=%2Fcms",
    });
  }
  assert.deepEqual(contentRequestDecision({ pathname: "/cms/login", token, nowMs, env }), { kind: "allow" });
  assert.deepEqual(contentRequestDecision({ pathname: "/cms/logout-inactivity", token: undefined, nowMs, env }), {
    kind: "redirect",
    location: "/login?next=%2Fcms%2Flogout-inactivity",
  });
});
