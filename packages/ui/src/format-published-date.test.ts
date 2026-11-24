import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPublishedDate } from "./format-published-date";

test("published dates use a short UTC month", () => {
  assert.equal(formatPublishedDate("2023-03-29T00:00:00.000Z"), "Mar 29, 2023");
  assert.equal(formatPublishedDate("2026-01-15T12:00:00.000Z"), "Jan 15, 2026");
  assert.equal(formatPublishedDate("2023-03-29T07:00:00.000Z"), "Mar 29, 2023");
  assert.equal(formatPublishedDate(null), null);
  assert.equal(formatPublishedDate("not-a-date"), null);
});
