import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { sessionCookieName } from "../../../packages/auth/src/session";
import { verifiedSession } from "../../../packages/auth/src/verified-session";
import { ensureEmailOnlyAuthSchema } from "../../../packages/auth/src/test-auth-schema";
import { legacyHmacSessionToken } from "../../../packages/auth/src/test-legacy-token";
import { config, proxy } from "./proxy";
import { testDatabaseUrl } from "./test-database";
import { ownerSessionToken } from "./test-session";

const contentHost = "https://snicol-com-content-git-cursor-pr-df34d2-spencer-nicols-projects.vercel.app";
const proxyLogin = "https://snicol-com-proxy-git-cursor-prev-ce6fa2-spencer-nicols-projects.vercel.app";

const touched = [
  "VERCEL_ENV",
  "VERCEL_GIT_COMMIT_REF",
  "VERCEL_PROJECT_NAME",
  "VERCEL_URL",
  "VERCEL_RELATED_PROJECTS",
  "SNICOL_AUTH_SECRET",
  "DATABASE_URL",
] as const;

function restore(saved: Map<string, string | undefined>) {
  for (const key of touched) {
    const value = saved.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

test("the content proxy reads process.env and sends signed-out cms paths to the proxy branch", async () => {
  const saved = new Map(touched.map((key) => [key, process.env[key]]));
  process.env.VERCEL_ENV = "preview";
  process.env.VERCEL_GIT_COMMIT_REF = "cursor/preview-cms-signin-6c56";
  process.env.VERCEL_PROJECT_NAME = "snicol-com-content";
  process.env.VERCEL_URL = "snicol-com-content-69mntxuef-spencer-nicols-projects.vercel.app";
  delete process.env.VERCEL_RELATED_PROJECTS;
  delete process.env.SNICOL_AUTH_SECRET;

  try {
    const cms = await proxy(new NextRequest(`${contentHost}/cms`));
    assert.equal(cms.status, 307);
    assert.equal(cms.headers.get("location"), `${proxyLogin}/login?next=%2Fcms`);
    assert.equal(cms.headers.get("cache-control"), "private, no-store");

    const posts = await proxy(new NextRequest(`${contentHost}/cms/collections/posts`));
    assert.equal(posts.status, 307);
    assert.equal(posts.headers.get("location"), `${proxyLogin}/login?next=%2Fcms%2Fcollections%2Fposts`);
  } finally {
    restore(saved);
  }
});

test("the content proxy keeps a production redirect on the request host", async () => {
  const saved = new Map(touched.map((key) => [key, process.env[key]]));
  process.env.VERCEL_ENV = "production";
  process.env.VERCEL_GIT_COMMIT_REF = "main";
  process.env.VERCEL_PROJECT_NAME = "snicol-com-content";
  process.env.VERCEL_URL = "snicol-com-content-69mntxuef-spencer-nicols-projects.vercel.app";
  delete process.env.VERCEL_RELATED_PROJECTS;

  try {
    const response = await proxy(new NextRequest("https://snicol.com/cms"));
    assert.equal(response.status, 307);
    assert.equal(response.headers.get("location"), "https://snicol.com/login?next=%2Fcms");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/);
    const notes = await proxy(new NextRequest("https://snicol.com/notes/field"));
    assert.equal(notes.status, 307);
    assert.equal(notes.headers.get("location"), "https://snicol.com/login?next=%2Fnotes%2Ffield");
    assert.equal(notes.headers.get("cache-control"), "private, no-store");
    assert.match(notes.headers.get("x-robots-tag") ?? "", /noindex/);
    const journal = await proxy(new NextRequest("https://snicol.com/journal"));
    assert.equal(journal.headers.get("cache-control"), "private, no-store");
    assert.match(journal.headers.get("x-robots-tag") ?? "", /noindex/);
  } finally {
    restore(saved);
  }
});

test("the content proxy leaves cms api responses unstamped", async () => {
  const media = await proxy(new NextRequest("https://snicol.com/cms/api/media/file/cover.png"));
  assert.equal(media.status, 200);
  assert.equal(media.headers.get("cache-control"), null);
  assert.equal(media.headers.get("x-robots-tag"), null);
});

test("blog routes stay out of the content proxy matcher", async () => {
  assert.equal(
    config.matcher.some((pattern) => pattern.includes("blog")),
    false,
  );
});

test("private routes stay uncached for no cookie, a bad cookie, a v1 cookie, and a valid cookie", async () => {
  const saved = new Map(touched.map((key) => [key, process.env[key]]));
  const secretText = "ab".repeat(32);
  process.env.VERCEL_ENV = "production";
  process.env.VERCEL_GIT_COMMIT_REF = "main";
  process.env.VERCEL_PROJECT_NAME = "snicol-com-content";
  process.env.VERCEL_URL = "snicol-com-content.vercel.app";
  delete process.env.VERCEL_RELATED_PROJECTS;
  process.env.SNICOL_AUTH_SECRET = secretText;
  process.env.DATABASE_URL = testDatabaseUrl("payload_test", "payload:payload_local_test");
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    await ensureEmailOnlyAuthSchema(pool);
  } finally {
    await pool.end();
  }
  const nowMs = Date.now();
  const valid = await ownerSessionToken();
  const v1 = legacyHmacSessionToken(Buffer.from(secretText, "hex"), nowMs);
  try {
    assert.equal(await verifiedSession({ env: process.env, nowMs }), undefined);
    assert.equal(await verifiedSession({ token: "not-a-session", env: process.env, nowMs }), undefined);
    assert.equal(await verifiedSession({ token: v1, env: process.env, nowMs }), undefined);
    assert.equal((await verifiedSession({ token: valid, env: process.env, nowMs }))?.role, "owner");

    const cookies = [undefined, "not-a-session", v1, valid] as const;
    for (const token of cookies) {
      for (const path of ["/notes", "/journal/entry"]) {
        const headers = new Headers();
        if (token !== undefined) headers.set("cookie", `${sessionCookieName}=${token}`);
        const response = await proxy(new NextRequest(`https://snicol.com${path}`, { headers }));
        assert.equal(response.headers.get("cache-control"), "private, no-store", path);
        assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/);
        if (token === valid) assert.equal(response.status, 200);
        else assert.equal(response.status, 307);
      }
    }
  } finally {
    restore(saved);
  }
});
