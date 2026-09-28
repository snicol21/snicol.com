import assert from "node:assert/strict";
import { test } from "node:test";
import { catalog, getCatalogEntry } from "./catalog";

test("every slug is unique", () => {
  const slugs = catalog.map((entry) => entry.slug);
  const unique = new Set(slugs);
  assert.equal(unique.size, slugs.length, `duplicate slugs found: ${slugs.join(", ")}`);
});

test("every entry declares at least one server or client example", () => {
  for (const entry of catalog) {
    const total = entry.serverExamples.length + entry.clientExamples.length;
    assert.ok(total > 0, `${entry.slug} has no serverExamples or clientExamples`);
  }
});

test("every entry has non-empty accessibility notes", () => {
  for (const entry of catalog) {
    assert.ok(entry.a11yNotes.length > 0, `${entry.slug} has no a11yNotes`);
    for (const note of entry.a11yNotes) {
      assert.ok(note.trim().length > 0, `${entry.slug} has a blank a11yNotes entry`);
    }
  }
});

test("every entry has a non-empty title and summary", () => {
  for (const entry of catalog) {
    assert.ok(entry.title.trim().length > 0, `${entry.slug} has an empty title`);
    assert.ok(entry.summary.trim().length > 0, `${entry.slug} has an empty summary`);
  }
});

test("getCatalogEntry finds a known slug and returns undefined for an unknown one", () => {
  assert.equal(getCatalogEntry("button")?.title, "Button");
  assert.equal(getCatalogEntry("does-not-exist"), undefined);
});
