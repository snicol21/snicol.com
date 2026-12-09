import assert from "node:assert/strict";
import { test } from "node:test";
import { siteSocialMetadata } from "./site-title";

test("social metadata sets one og:locale of en_US on the layout and on a page", () => {
  const metadata = siteSocialMetadata({ path: "/og-home.png", alt: "FAKE DEMO" });
  assert.equal(metadata.openGraph.locale, "en_US");
  const page = metadata.sitePageMetadata("X");
  assert.equal(page.openGraph.locale, "en_US");
  assert.equal(
    Object.keys(page.openGraph).filter((key) => key === "locale").length,
    1,
  );
});
