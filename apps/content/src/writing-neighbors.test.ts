import assert from "node:assert/strict";
import { test } from "node:test";
import { writingNeighbors } from "./writing-neighbors";

const items = [{ slug: "newest" }, { slug: "middle" }, { slug: "oldest" }] as const;

test("writingNeighbors treats previous as older and next as newer", () => {
  assert.deepEqual(writingNeighbors(items, "newest"), { previous: items[1], next: undefined });
  assert.deepEqual(writingNeighbors(items, "middle"), { previous: items[2], next: items[0] });
  assert.deepEqual(writingNeighbors(items, "oldest"), { previous: undefined, next: items[1] });
  assert.deepEqual(writingNeighbors(items, "missing"), {});
});
