import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { familyStoryRedirectLocation } from "./family-redirect.mjs";

test("family story redirects keep the standalone origin and nested path", () => {
  assert.equal(familyStoryRedirectLocation("/family"), "https://family.snicol.com/");
  assert.equal(familyStoryRedirectLocation("/family/"), "https://family.snicol.com/");
  assert.equal(familyStoryRedirectLocation("/family/slides", "?from=home"), "https://family.snicol.com/slides?from=home");
  assert.equal(familyStoryRedirectLocation("/family-story"), undefined);
  assert.equal(familyStoryRedirectLocation("/"), undefined);
});

test("the local gateway and Home config both send /family to the family site", async () => {
  const proxy = await readFile(new URL("./proxy.mjs", import.meta.url), "utf8");
  const home = await readFile(new URL("../apps/home/next.config.ts", import.meta.url), "utf8");
  assert.match(proxy, /familyStoryRedirectLocation/);
  assert.match(proxy, /writeHead\(308/);
  assert.match(home, /source: "\/family"/);
  assert.match(home, /destination: "https:\/\/family\.snicol\.com"/);
  assert.match(home, /source: "\/family\/:path\*"/);
  assert.match(home, /permanent: true/);
});
