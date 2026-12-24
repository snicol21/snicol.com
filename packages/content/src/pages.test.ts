import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cmsPageFromList,
  cmsPageFromPayload,
  loadPublishedPage,
  pageBlockFrom,
  publishedPageUrl,
} from "./pages.ts";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("published page URLs ask for one published slug", () => {
  const href = publishedPageUrl("https://snicol.com", "about");
  assert.match(href, /\/cms\/api\/pages\?/);
  assert.match(href, /where%5Bslug%5D%5Bequals%5D=about/);
  assert.match(href, /where%5B_status%5D%5Bequals%5D=published/);
  assert.match(href, /draft=false/);
});

test("page parsing keeps published copy and drops drafts", () => {
  assert.equal(cmsPageFromPayload({ _status: "draft", slug: "about", title: "About" }), undefined);
  const page = cmsPageFromPayload({
    _status: "published",
    slug: "about",
    title: "About",
    subtitle: "Lede",
    leadPhoto: { portrait: "family" },
    sections: [
      { blockType: "text", aside: "Note", paragraphs: ["Hello"] },
      { blockType: "image", images: [{ portrait: "fishing" }, { portrait: "stadium" }] },
      { blockType: "cta", links: [{ label: "Resume", href: "/resume" }] },
    ],
  });
  assert.equal(page?.title, "About");
  assert.equal(page?.leadPhoto?.portrait, "family");
  assert.equal(page?.sections[0]?.kind, "text");
  assert.equal(page?.sections[1]?.kind, "image");
  assert.equal(page?.sections[2]?.kind, "cta");
});

test("empty or unknown blocks are skipped and empty lists stay empty", () => {
  assert.equal(pageBlockFrom({ blockType: "image", images: [] }), undefined);
  assert.equal(pageBlockFrom({ blockType: "cta" }), undefined);
  assert.equal(pageBlockFrom({ blockType: "quote" }), undefined);
  const text = pageBlockFrom({ blockType: "text" });
  assert.equal(text?.kind, "text");
  assert.deepEqual(cmsPageFromList({ docs: [] }, "about"), undefined);
});

test("the loader returns undefined when CMS is unreachable or unseeded", async () => {
  const logs: unknown[][] = [];
  const previous = console.error;
  console.error = (...args: unknown[]) => {
    logs.push(args);
  };
  try {
    const missing = await loadPublishedPage({
      slug: "about",
      origin: "https://snicol.com",
      fetchImpl: async () => jsonResponse({ docs: [] }),
    });
    assert.equal(missing, undefined);
    const down = await loadPublishedPage({
      slug: "about",
      origin: "https://snicol.com",
      fetchImpl: async () => jsonResponse({ message: "down" }, 503),
    });
    assert.equal(down, undefined);
    const broken = await loadPublishedPage({
      slug: "about",
      origin: "https://snicol.com",
      fetchImpl: async () => {
        throw new Error("offline");
      },
    });
    assert.equal(broken, undefined);
    assert.ok(logs.length >= 3);
  } finally {
    console.error = previous;
  }
});
