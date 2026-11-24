import assert from "node:assert/strict";
import { test } from "node:test";
import { adminLinks } from "./admin/links";

test("the admin hub links to notes, journal, and the cms", () => {
  assert.deepEqual(
    adminLinks.map((link) => link.href),
    ["/notes", "/journal", "/cms"],
  );
});
