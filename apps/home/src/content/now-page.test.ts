import assert from "node:assert/strict";
import { test } from "node:test";
import { fallbackNowPage, loadNowPage, nowPageFromPayload, nowUpdatedLine } from "./now-page";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function load(fetchImpl: typeof fetch) {
  const logs: unknown[][] = [];
  const previous = console.error;
  console.error = (...args: unknown[]) => {
    logs.push(args);
  };
  try {
    const page = await loadNowPage({ fetchImpl });
    return { page, logs };
  } finally {
    console.error = previous;
  }
}

test("a live Now global renders its items and last-updated line", async () => {
  const { page, logs } = await load(async () =>
    jsonResponse({
      lede: "Live lede.",
      updatedAtLabel: "Last updated December 23, 2026.",
      items: [{ category: "Reading", title: "A book", body: "Notes on the book.", href: "/blog", linkLabel: "Read" }],
    }),
  );
  assert.equal(page.lede, "Live lede.");
  assert.equal(page.updatedLine, "Last updated December 23, 2026.");
  assert.equal(page.items[0]?.category, "Reading");
  assert.deepEqual(logs, []);
});

test("an empty or unreachable Now global falls back to the current cards", async () => {
  const empty = await load(async () => jsonResponse({ lede: "Empty", items: [] }));
  assert.deepEqual(empty.page, fallbackNowPage);
  const down = await load(async () => jsonResponse({ message: "down" }, 503));
  assert.deepEqual(down.page, fallbackNowPage);
  const broken = await load(async () => {
    throw new Error("offline");
  });
  assert.deepEqual(broken.page, fallbackNowPage);
});

test("Now payload parsing keeps optional category and formats a save date", () => {
  assert.equal(nowUpdatedLine(null, "2026-12-23T12:00:00.000Z"), "Last updated December 23, 2026.");
  const parsed = nowPageFromPayload({
    lede: "Hello",
    items: [{ title: "One", body: "Body" }],
  });
  assert.equal(parsed?.items[0]?.category, null);
});
