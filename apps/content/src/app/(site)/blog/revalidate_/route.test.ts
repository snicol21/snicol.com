import assert from "node:assert/strict";
import { test } from "node:test";
import { blogRevalidateResponse } from "./route";

const testSecret = "test-only-revalidate-secret";

function request(secret?: string, slug?: string): Request {
  const headers = new Headers();
  if (secret !== undefined) headers.set("x-revalidate-secret", secret);
  const url = new URL("http://localhost/blog/revalidate_");
  if (slug !== undefined) url.searchParams.set("slug", slug);
  return new Request(url, { method: "POST", headers });
}

test("the blog revalidate route rejects a missing or wrong secret", () => {
  const calls: string[] = [];
  const revalidate = (tag: string) => {
    calls.push(tag);
  };
  const missing = blogRevalidateResponse(request(), {}, revalidate);
  const wrong = blogRevalidateResponse(request("wrong-secret"), { REVALIDATE_SECRET: testSecret }, revalidate);
  assert.equal(missing.status, 401);
  assert.equal(missing.headers.get("cache-control"), "no-store");
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get("cache-control"), "no-store");
  assert.deepEqual(calls, []);
});

test("the blog revalidate route expires the list and a valid slug", () => {
  const calls: string[] = [];
  const revalidate = (tag: string) => {
    calls.push(tag);
  };
  const list = blogRevalidateResponse(request(testSecret), { REVALIDATE_SECRET: testSecret }, revalidate);
  const post = blogRevalidateResponse(request(testSecret, "local-timing-cover"), { REVALIDATE_SECRET: testSecret }, revalidate);
  const ignored = blogRevalidateResponse(request(testSecret, "../secret"), { REVALIDATE_SECRET: testSecret }, revalidate);
  assert.equal(list.status, 200);
  assert.equal(post.status, 200);
  assert.equal(ignored.status, 200);
  assert.equal(list.headers.get("cache-control"), "no-store");
  assert.deepEqual(calls, ["blog-posts", "blog-posts", "blog-post:local-timing-cover", "blog-posts"]);
  assert.equal(JSON.stringify(calls).includes(testSecret), false);
});
