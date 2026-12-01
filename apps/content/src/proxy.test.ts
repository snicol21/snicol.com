import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

const contentHost = "https://snicol-com-content-git-cursor-pr-df34d2-spencer-nicols-projects.vercel.app";
const proxyLogin = "https://snicol-com-proxy-git-cursor-prev-ce6fa2-spencer-nicols-projects.vercel.app";

const touched = [
  "VERCEL_ENV",
  "VERCEL_GIT_COMMIT_REF",
  "VERCEL_PROJECT_NAME",
  "VERCEL_URL",
  "VERCEL_RELATED_PROJECTS",
  "SNICOL_AUTH_SECRET",
] as const;

function restore(saved: Map<string, string | undefined>) {
  for (const key of touched) {
    const value = saved.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

test("the content proxy reads process.env and sends signed-out cms paths to the proxy branch", () => {
  const saved = new Map(touched.map((key) => [key, process.env[key]]));
  process.env.VERCEL_ENV = "preview";
  process.env.VERCEL_GIT_COMMIT_REF = "cursor/preview-cms-signin-6c56";
  process.env.VERCEL_PROJECT_NAME = "snicol-com-content";
  process.env.VERCEL_URL = "snicol-com-content-69mntxuef-spencer-nicols-projects.vercel.app";
  delete process.env.VERCEL_RELATED_PROJECTS;
  delete process.env.SNICOL_AUTH_SECRET;

  try {
    const cms = proxy(new NextRequest(`${contentHost}/cms`));
    assert.equal(cms.status, 307);
    assert.equal(cms.headers.get("location"), `${proxyLogin}/login?next=%2Fcms`);

    const posts = proxy(new NextRequest(`${contentHost}/cms/collections/posts`));
    assert.equal(posts.status, 307);
    assert.equal(posts.headers.get("location"), `${proxyLogin}/login?next=%2Fcms%2Fcollections%2Fposts`);
  } finally {
    restore(saved);
  }
});

test("the content proxy keeps a production redirect on the request host", () => {
  const saved = new Map(touched.map((key) => [key, process.env[key]]));
  process.env.VERCEL_ENV = "production";
  process.env.VERCEL_GIT_COMMIT_REF = "main";
  process.env.VERCEL_PROJECT_NAME = "snicol-com-content";
  process.env.VERCEL_URL = "snicol-com-content-69mntxuef-spencer-nicols-projects.vercel.app";
  delete process.env.VERCEL_RELATED_PROJECTS;

  try {
    const response = proxy(new NextRequest("https://snicol.com/cms"));
    assert.equal(response.status, 307);
    assert.equal(response.headers.get("location"), "https://snicol.com/login?next=%2Fcms");
    const notes = proxy(new NextRequest("https://snicol.com/notes/field"));
    assert.equal(notes.status, 307);
    assert.equal(notes.headers.get("location"), "https://snicol.com/login?next=%2Fnotes%2Ffield");
    assert.equal(notes.headers.get("cache-control"), "private, no-store");
    assert.match(notes.headers.get("x-robots-tag") ?? "", /noindex/);
    const journal = proxy(new NextRequest("https://snicol.com/journal"));
    assert.equal(journal.headers.get("cache-control"), "private, no-store");
    assert.match(journal.headers.get("x-robots-tag") ?? "", /noindex/);
  } finally {
    restore(saved);
  }
});
