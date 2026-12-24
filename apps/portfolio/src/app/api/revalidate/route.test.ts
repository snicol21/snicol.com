import assert from "node:assert/strict";
import { test } from "node:test";
import { portfolioProjectsTag } from "@/content/projects-page";
import { portfolioRevalidateResponse } from "./route";

const testSecret = "test-only-revalidate-secret";

function request(secret?: string): Request {
  const headers = new Headers();
  if (secret !== undefined) headers.set("x-revalidate-secret", secret);
  return new Request("http://localhost/portfolio/api/revalidate", { method: "POST", headers });
}

test("the revalidate endpoint returns 401 without the secret or with the wrong secret", () => {
  const calls: string[] = [];
  const revalidate = (tag: string) => {
    calls.push(tag);
  };
  const missing = portfolioRevalidateResponse(request(), {}, revalidate);
  const wrong = portfolioRevalidateResponse(request("wrong-secret"), { REVALIDATE_SECRET: testSecret }, revalidate);
  assert.equal(missing.status, 401);
  assert.equal(missing.headers.get("cache-control"), "no-store");
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get("cache-control"), "no-store");
  assert.deepEqual(calls, []);
});

test("the revalidate endpoint returns 200 and expires the portfolio projects tag", () => {
  const calls: string[] = [];
  const response = portfolioRevalidateResponse(request(testSecret), { REVALIDATE_SECRET: testSecret }, (tag) => {
    calls.push(tag);
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(calls, [portfolioProjectsTag]);
});
