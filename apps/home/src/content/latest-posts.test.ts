import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { latestWritingTag, loadLatestPosts } from "./latest-posts";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function published(slug: string, title: string, publishedAt: string) {
  return { _status: "published", slug, title, publishedAt };
}

async function load(
  fetchImpl: typeof fetch,
): Promise<{ readonly posts: Awaited<ReturnType<typeof loadLatestPosts>>; readonly logs: unknown[][] }> {
  const logs: unknown[][] = [];
  const previous = console.error;
  console.error = (...args: unknown[]) => {
    logs.push(args);
  };
  try {
    const posts = await loadLatestPosts({ fetchImpl });
    return { posts, logs };
  } finally {
    console.error = previous;
  }
}

test("an empty published list is not a failure", async () => {
  const { posts, logs } = await load(async () => jsonResponse({ docs: [] }));
  assert.deepEqual(posts, []);
  assert.deepEqual(logs, []);
});

test("a failed or unreadable content response yields no posts", async () => {
  const down = await load(async () => jsonResponse({ message: "down" }, 503));
  assert.deepEqual(down.posts, []);
  assert.deepEqual(down.logs, [[{ source: "latest-writing", status: 503 }]]);

  const offline = await load(async () => {
    throw new Error("offline");
  });
  assert.deepEqual(offline.posts, []);
  assert.deepEqual(offline.logs, [[{ source: "latest-writing", reason: "Error" }]]);

  const badJson = await load(async () => new Response("not-json", { status: 200 }));
  assert.deepEqual(badJson.posts, []);
  assert.deepEqual(badJson.logs, [[{ source: "latest-writing", reason: "SyntaxError" }]]);

  const badShape = await load(async () => jsonResponse({ docs: { title: "nope" } }));
  assert.deepEqual(badShape.posts, []);
  assert.deepEqual(badShape.logs, [[{ source: "latest-writing", reason: "unexpected-payload" }]]);
});

test("latest posts are the three newest published rows", async () => {
  const { posts, logs } = await load(async () =>
    jsonResponse({
      docs: [
        published("older-note", "FAKE DEMO: Older", "2023-03-29T00:00:00.000Z"),
        { _status: "draft", slug: "hidden-draft", title: "FAKE DEMO DRAFT", publishedAt: "2026-12-01T00:00:00.000Z" },
        published("Bad Slug", "FAKE DEMO: Bad slug", "2026-06-01T00:00:00.000Z"),
        published("middle-note", "FAKE DEMO: Middle", "2024-06-01T00:00:00.000Z"),
        published("newest-note", "FAKE DEMO: Newest", "2025-11-24T00:00:00.000Z"),
        published("ancient-note", "FAKE DEMO: Ancient", "2020-01-01T00:00:00.000Z"),
        published("blank-date", "FAKE DEMO: Blank", "not-a-date"),
        { _status: "published", slug: "missing-title", title: "  ", publishedAt: "2026-01-01T00:00:00.000Z" },
      ],
    }),
  );
  assert.deepEqual(logs, []);
  assert.deepEqual(
    posts.map((post) => post.slug),
    ["newest-note", "middle-note", "older-note"],
  );
  assert.equal(posts[2]?.publishedAt, "2023-03-29T00:00:00.000Z");
  assert.equal(posts[2]?.excerpt, "");
  assert.equal(posts[2]?.readingMinutes, undefined);
});

test("latest posts keep the excerpt and a reading time from the content", async () => {
  const content = {
    root: {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [{ type: "text", text: "alpha beta gamma", version: 1 }],
          version: 1,
        },
      ],
      version: 1,
    },
  };
  const { posts, logs } = await load(async () =>
    jsonResponse({
      docs: [
        {
          ...published("weird-note", "FAKE DEMO: Weird", "2024-03-01T00:00:00.000Z"),
          excerpt: 12,
          content: "nope",
        },
        {
          ...published("blank-note", "FAKE DEMO: Blank", "2024-02-01T00:00:00.000Z"),
        },
        {
          ...published("noted", "FAKE DEMO: Noted", "2024-01-01T00:00:00.000Z"),
          excerpt: "A short excerpt.",
          content,
        },
      ],
    }),
  );
  assert.deepEqual(logs, []);
  assert.deepEqual(
    posts.map((post) => post.slug),
    ["weird-note", "blank-note", "noted"],
  );
  assert.equal(posts[0]?.excerpt, "");
  assert.equal(posts[0]?.readingMinutes, undefined);
  assert.equal(posts[1]?.excerpt, "");
  assert.equal(posts[1]?.readingMinutes, undefined);
  assert.equal(posts[2]?.excerpt, "A short excerpt.");
  assert.equal(posts[2]?.readingMinutes, 1);
});

test("Home asks the public posts feed for three published rows", async () => {
  let requested: URL | undefined;
  let revalidate: number | false | undefined;
  let tags: readonly string[] | undefined;
  let signal: AbortSignal | null | undefined;
  const fetchImpl: typeof fetch = async (input, init) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    requested = new URL(href);
    revalidate = init?.next?.revalidate;
    tags = init?.next?.tags;
    signal = init?.signal;
    return jsonResponse({ docs: [] });
  };
  await loadLatestPosts({ fetchImpl });
  assert.equal(requested?.origin, "https://snicol.com");
  assert.equal(requested?.pathname, "/cms/api/posts");
  assert.equal(requested?.searchParams.get("limit"), "3");
  assert.equal(requested?.searchParams.get("sort"), "-publishedAt");
  assert.equal(requested?.searchParams.get("draft"), "false");
  assert.equal(requested?.searchParams.get("depth"), "0");
  assert.equal(requested?.searchParams.get("where[_status][equals]"), "published");
  assert.equal(requested?.searchParams.get("select[title]"), "true");
  assert.equal(requested?.searchParams.get("select[slug]"), "true");
  assert.equal(requested?.searchParams.get("select[excerpt]"), "true");
  assert.equal(requested?.searchParams.get("select[content]"), "true");
  assert.equal(requested?.searchParams.get("select[publishedAt]"), "true");
  assert.equal(requested?.searchParams.get("select[_status]"), "true");
  assert.equal(revalidate, 600);
  assert.deepEqual(tags, [latestWritingTag]);
  assert.ok(signal instanceof AbortSignal);
  const source = readFileSync(new URL("./latest-posts.ts", import.meta.url), "utf8");
  assert.match(source, /const timeoutMs = 2000;/);
  assert.match(source, /AbortSignal\.timeout\(timeoutMs\)/);
  assert.match(source, /const revalidateSeconds = 600;/);
});
