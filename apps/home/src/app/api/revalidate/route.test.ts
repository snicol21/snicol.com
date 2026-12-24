import assert from "node:assert/strict";
import { test } from "node:test";
import { aboutPageTag } from "@/content/about-page";
import { latestWritingTag } from "@/content/latest-posts";
import { nowPageTag } from "@/content/now-page";
import { resumePageTag } from "@/content/resume-page";
import { usesPageTag } from "@/content/uses-page";
import { latestWritingRevalidateResponse } from "./route";

const testSecret = "test-only-revalidate-secret";

function request(secret?: string): Request {
  const headers = new Headers();
  if (secret !== undefined) headers.set("x-revalidate-secret", secret);
  return new Request("http://localhost/api/revalidate", { method: "POST", headers });
}

test("the revalidate endpoint returns 401 without the secret or with the wrong secret", () => {
  const calls: string[] = [];
  const revalidate = (tag: string) => {
    calls.push(tag);
  };
  const missing = latestWritingRevalidateResponse(request(), {}, revalidate);
  const wrong = latestWritingRevalidateResponse(request("wrong-secret"), { REVALIDATE_SECRET: testSecret }, revalidate);
  assert.equal(missing.status, 401);
  assert.equal(missing.headers.get("cache-control"), "no-store");
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get("cache-control"), "no-store");
  assert.deepEqual(calls, []);
});

test("the revalidate endpoint returns 200 and expires the latest writing tag", () => {
  const calls: string[] = [];
  const response = latestWritingRevalidateResponse(request(testSecret), { REVALIDATE_SECRET: testSecret }, (tag) => {
    calls.push(tag);
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(calls, [latestWritingTag, nowPageTag, usesPageTag, resumePageTag, aboutPageTag]);
});
