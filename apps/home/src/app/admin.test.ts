import assert from "node:assert/strict";
import { test } from "node:test";
import { adminLinks } from "./admin/links";

test("the admin hub links to notes, journal, and the cms", () => {
  assert.deepEqual(adminLinks, [
    { href: "/notes", title: "Notes", hint: "Private notes, with pins and tags." },
    { href: "/journal", title: "Journal", hint: "Private journal, grouped by date." },
    { href: "/cms", title: "CMS", hint: "Edit blog posts in Payload." },
  ]);
});
