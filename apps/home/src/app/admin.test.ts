import assert from "node:assert/strict";
import { test } from "node:test";
import { pageListing } from "@snicol/ui/site-routes";
import { adminLinks } from "./admin/links";

test("the admin hub links use each page's eyebrow and h1", () => {
  assert.deepEqual(
    adminLinks,
    (["/notes", "/journal", "/cms", "/account/security"] as const).map((href) => {
      const listing = pageListing(href);
      return {
        href,
        title: listing.subtitle,
        hint: href === "/account/security" ? "Passkeys, authenticator backup, and sessions." : listing.label,
      };
    }),
  );
  assert.deepEqual(adminLinks.map((link) => [link.title, link.hint]), [
    ["Notes", "Writing"],
    ["Journal", "Writing"],
    ["CMS", "Editor"],
    ["Security", "Passkeys, authenticator backup, and sessions."],
  ]);
});
