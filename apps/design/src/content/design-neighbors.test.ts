import assert from "node:assert/strict";
import { test } from "node:test";
import { catalog } from "./catalog";
import { designNeighbors, designTraversalPages } from "./design-neighbors";

test("design traversal follows motion, then catalog order, without wrapping", () => {
  assert.deepEqual(
    designTraversalPages.map((page) => page.href),
    ["/design/motion", ...catalog.map((entry) => `/design/catalog/${entry.slug}`)],
  );
  assert.equal(designNeighbors("/design/motion")?.previous, undefined);
  assert.equal(designNeighbors("/design/motion")?.next?.href, "/design/catalog/button");
  assert.equal(designNeighbors("/design/catalog/button")?.previous?.href, "/design/motion");
  assert.equal(designNeighbors("/design/catalog/button")?.next?.href, "/design/catalog/card");
  assert.equal(designNeighbors("/design/catalog/tooltip")?.next, undefined);
  assert.equal(designNeighbors("/design/catalog/tooltip")?.previous?.title, "Toggle Group");
});
