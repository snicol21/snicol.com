import assert from "node:assert/strict";
import { test } from "node:test";
import { signSession } from "../../../packages/auth/src/session";
import { contentRequestDecision } from "./gate";

const secretHex = "cd".repeat(32);

test("cms api stays open to the access rules and the admin redirects when signed out", async () => {
  const env = { ...process.env, SNICOL_AUTH_SECRET: secretHex };
  const nowMs = Date.now();
  assert.deepEqual(await contentRequestDecision({ pathname: "/cms/api/posts", token: undefined, nowMs, env }), {
    kind: "allow",
  });
  assert.deepEqual(await contentRequestDecision({ pathname: "/cms", token: undefined, nowMs, env }), {
    kind: "redirect",
    location: "/login?next=%2Fcms",
  });
  assert.deepEqual(await contentRequestDecision({ pathname: "/journal", token: undefined, nowMs, env }), {
    kind: "redirect",
    location: "/login?next=%2Fjournal",
  });
  assert.deepEqual(await contentRequestDecision({ pathname: "/notes", token: undefined, nowMs, env }), {
    kind: "redirect",
    location: "/login?next=%2Fnotes",
  });
  const token = signSession(Buffer.from(secretHex, "hex"), nowMs);
  assert.deepEqual(await contentRequestDecision({ pathname: "/cms", token, nowMs, env }), { kind: "allow" });
  assert.deepEqual(await contentRequestDecision({ pathname: "/blog", token: undefined, nowMs, env }), { kind: "allow" });
  for (const pathname of ["/cms/login", "/cms/logout", "/cms/create-first-user", "/cms/forgot", "/cms/reset/token"]) {
    assert.deepEqual(await contentRequestDecision({ pathname, token: undefined, nowMs, env }), {
      kind: "redirect",
      location: "/login?next=%2Fcms",
    });
  }
  assert.deepEqual(await contentRequestDecision({ pathname: "/cms/login", token, nowMs, env }), { kind: "allow" });
  assert.deepEqual(await contentRequestDecision({ pathname: "/cms/logout-inactivity", token: undefined, nowMs, env }), {
    kind: "redirect",
    location: "/login?next=%2Fcms%2Flogout-inactivity",
  });

  const proxyHost = "snicol-com-proxy-git-demo-spencer-nicols-projects.vercel.app";
  const previewEnv = {
    ...env,
    VERCEL_ENV: "preview",
    VERCEL_RELATED_PROJECTS: JSON.stringify([
      { project: { name: "snicol-com-proxy" }, preview: { branch: proxyHost } },
    ]),
  };
  assert.deepEqual(await contentRequestDecision({ pathname: "/cms", token: undefined, nowMs, env: previewEnv }), {
    kind: "redirect",
    location: `https://${proxyHost}/login?next=%2Fcms`,
  });
  assert.deepEqual(await contentRequestDecision({ pathname: "/cms", token, nowMs, env: previewEnv }), { kind: "allow" });
  const productionEnv = { ...previewEnv, VERCEL_ENV: "production" };
  assert.deepEqual(await contentRequestDecision({ pathname: "/cms", token: undefined, nowMs, env: productionEnv }), {
    kind: "redirect",
    location: "/login?next=%2Fcms",
  });

  const derivedEnv = {
    ...env,
    VERCEL_ENV: "preview",
    VERCEL_RELATED_PROJECTS: "",
    VERCEL_GIT_COMMIT_REF: "cursor/preview-cms-signin-6c56",
    VERCEL_PROJECT_NAME: "snicol-com-content",
    VERCEL_URL: "snicol-com-content-69mntxuef-spencer-nicols-projects.vercel.app",
  };
  const proxyBranch = "https://snicol-com-proxy-git-cursor-prev-ce6fa2-spencer-nicols-projects.vercel.app";
  assert.deepEqual(await contentRequestDecision({ pathname: "/cms", token: undefined, nowMs, env: derivedEnv }), {
    kind: "redirect",
    location: `${proxyBranch}/login?next=%2Fcms`,
  });
  assert.deepEqual(
    await contentRequestDecision({ pathname: "/cms/collections/posts", token: undefined, nowMs, env: derivedEnv }),
    {
      kind: "redirect",
      location: `${proxyBranch}/login?next=%2Fcms%2Fcollections%2Fposts`,
    },
  );
  assert.deepEqual(
    await contentRequestDecision({ pathname: "/cms", token: undefined, nowMs, env: { ...env, VERCEL_ENV: "preview", VERCEL_RELATED_PROJECTS: "" } }),
    { kind: "redirect", location: "https://snicol.com/login?next=%2Fcms" },
  );
});
