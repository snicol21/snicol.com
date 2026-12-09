import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const description =
  "Posts by Spencer Nicol, who builds design systems and front-end platforms at Mayo Clinic Platform.";

test("the blog index sets its own description on the page, Open Graph, and Twitter", () => {
  const page = readFileSync(new URL("./app/(site)/blog/page.tsx", import.meta.url), "utf8");
  assert.equal(page.includes(description), true);
  assert.equal(page.includes("Posts by Spencer Nicol."), false);
  const openGraph = page.slice(page.indexOf("openGraph:"), page.indexOf("twitter:"));
  const twitter = page.slice(page.indexOf("twitter:"));
  assert.match(openGraph, /description\s*[,}]/);
  assert.match(twitter, /description\s*[,}]/);
  assert.match(openGraph, /absolute:\s*siteTitle\("Blog"\)/);
  assert.match(twitter, /absolute:\s*siteTitle\("Blog"\)/);
});
