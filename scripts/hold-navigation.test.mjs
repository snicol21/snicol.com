import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { holdCommand, holdMilliseconds } from "./hold-navigation.mjs";

test("hold-navigation takes N ms of CDP latency and does not delay the server", async () => {
  assert.equal(holdMilliseconds("450"), 450);
  assert.equal(holdMilliseconds(0), 0);
  assert.throws(() => holdMilliseconds("-1"), /--ms/);
  assert.throws(() => holdMilliseconds("3.5"), /--ms/);
  assert.equal(holdCommand(900), "node scripts/hold-navigation.mjs --ms 900");
  const source = await readFile(new URL("./hold-navigation.mjs", import.meta.url), "utf8");
  assert.match(source, /Network\.emulateNetworkConditions/);
  assert.match(source, /latency: ms/);
  assert.doesNotMatch(source, /SNICOL_|process\.env|searchParams|document\.cookie/);
});
