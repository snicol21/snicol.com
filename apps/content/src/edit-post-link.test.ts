import assert from "node:assert/strict";
import { test } from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { signSession } from "../../../packages/auth/src/session";
import { loadLatestPosts } from "../../home/src/content/latest-posts";
import { latestWritingRevalidateResponse } from "../../home/src/app/api/revalidate/route";
import { EditPostLink, isPayloadAdmin } from "./app/(site)/blog/edit-post-link";
import type { Post } from "./payload-types";

// tsx compiles @snicol/ui with the classic JSX runtime when this file loads it.
Object.assign(globalThis, { React });

process.env.DATABASE_URL = "postgresql://payload:payload_local_test@127.0.0.1:5432/payload_edit_link";
process.env.PAYLOAD_SECRET = "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET = "ab".repeat(32);
process.env.VERCEL_ENV = "production";
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.REVALIDATE_SECRET;

const content: Post["content"] = {
  root: {
    type: "root",
    children: [
      {
        type: "paragraph",
        version: 1,
        children: [{ type: "text", text: "A public sentence.", version: 1 }],
        direction: "ltr",
        format: "",
        indent: 0,
      },
    ],
    direction: "ltr",
    format: "",
    indent: 0,
    version: 1,
  },
};

test("only a Payload admin user turns the edit link on", () => {
  assert.equal(isPayloadAdmin(null), false);
  assert.equal(isPayloadAdmin({ user: null }), false);
  assert.equal(isPayloadAdmin({ user: { roles: ["editor"] } }), false);
  assert.equal(isPayloadAdmin({ user: { roles: ["viewer"] } }), false);
  assert.equal(isPayloadAdmin({ user: { roles: ["admin"] } }), true);
});

test("the edit link renders nothing until the browser confirms an admin", () => {
  const markup = renderToStaticMarkup(createElement(EditPostLink, { id: 7 }));
  assert.equal(markup, "");
  assert.doesNotMatch(markup, /Edit|blog-edit|\/cms\/collections\/posts\//);
});

test("an anonymous post page render has no Edit link", async () => {
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const { default: BlogPostPage } = await import("./app/(site)/blog/[slug]/page");
  const payload = await getPayload({ config });
  await payload.db.migrate();
  delete process.env.REVALIDATE_SECRET;
  const slug = "edit-link-anonymous";
  const existing = await payload.find({
    collection: "posts",
    depth: 0,
    draft: true,
    limit: 1,
    overrideAccess: true,
    where: { slug: { equals: slug } },
  });
  for (const doc of existing.docs) {
    await payload.delete({ collection: "posts", id: doc.id, overrideAccess: true });
  }
  const created = await payload.create({
    collection: "posts",
    draft: false,
    overrideAccess: true,
    data: {
      title: "Anonymous render",
      slug,
      excerpt: "A public sentence.",
      content,
      _status: "published",
    },
  });
  try {
    const page = await BlogPostPage({ params: Promise.resolve({ slug }) });
    const markup = renderToStaticMarkup(page);
    assert.match(markup, /Anonymous render/);
    assert.doesNotMatch(markup, /blog-edit/);
    assert.doesNotMatch(markup, /\/cms\/collections\/posts\//);
    assert.doesNotMatch(markup, />Edit</);
  } finally {
    await payload.delete({ collection: "posts", id: created.id, overrideAccess: true });
  }
});

// The live-row lookup runs after the save returns, so the test waits for it.
function waitForRevalidate(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 200));
}

test("publishing calls home and saving a draft does not", async () => {
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const payload = await getPayload({ config });
  const calls: string[] = [];
  const previousFetch = globalThis.fetch;
  const previousSecret = process.env.REVALIDATE_SECRET;
  const previousOrigin = process.env.HOME_ORIGIN;
  process.env.REVALIDATE_SECRET = "test-only-revalidate-secret";
  process.env.HOME_ORIGIN = "http://127.0.0.1:9";
  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    calls.push(`${init?.method ?? "GET"} ${url}`);
    return new Response(null, { status: 200 });
  };
  const slug = "revalidate-hook-post";
  const clear = async () => {
    const existing = await payload.find({
      collection: "posts",
      depth: 0,
      draft: true,
      limit: 10,
      overrideAccess: true,
      where: { slug: { equals: slug } },
    });
    for (const doc of existing.docs) {
      await payload.delete({ collection: "posts", id: doc.id, overrideAccess: true });
    }
  };
  try {
    await clear();
    calls.length = 0;
    const created = await payload.create({
      collection: "posts",
      draft: true,
      overrideAccess: true,
      data: {
        title: "Draft only",
        slug,
        excerpt: "A public sentence.",
        content,
        _status: "draft",
      },
    });
    assert.deepEqual(calls, []);

    await payload.update({
      collection: "posts",
      id: created.id,
      draft: false,
      overrideAccess: true,
      data: { _status: "published" },
    });
    assert.deepEqual(calls, ["POST http://127.0.0.1:9/api/revalidate"]);

    calls.length = 0;
    await payload.update({
      collection: "posts",
      id: created.id,
      draft: true,
      overrideAccess: true,
      data: { title: "Unpublished edit", _status: "draft" },
    });
    await waitForRevalidate();
    assert.deepEqual(calls, []);

    await payload.update({
      collection: "posts",
      id: created.id,
      draft: false,
      overrideAccess: true,
      data: { title: "Published edit", _status: "published" },
    });
    assert.deepEqual(calls, ["POST http://127.0.0.1:9/api/revalidate"]);

    calls.length = 0;
    await payload.update({
      collection: "posts",
      id: created.id,
      draft: false,
      overrideAccess: true,
      data: { _status: "draft" },
    });
    await waitForRevalidate();
    assert.deepEqual(calls, ["POST http://127.0.0.1:9/api/revalidate"]);

    calls.length = 0;
    await payload.delete({ collection: "posts", id: created.id, overrideAccess: true });
    assert.deepEqual(calls, []);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousSecret === undefined) delete process.env.REVALIDATE_SECRET;
    else process.env.REVALIDATE_SECRET = previousSecret;
    if (previousOrigin === undefined) delete process.env.HOME_ORIGIN;
    else process.env.HOME_ORIGIN = previousOrigin;
    await clear().catch(() => undefined);
  }
});

test("unpublish after a saved draft posts once and the next home load drops the post", async () => {
  const { getPayload } = await import("payload");
  const { REST_PATCH } = await import("@payloadcms/next/routes");
  const { default: config } = await import("./payload.config");
  const payload = await getPayload({ config });
  const patch = REST_PATCH(config);
  const statuses: number[] = [];
  const previousFetch = globalThis.fetch;
  const previousSecret = process.env.REVALIDATE_SECRET;
  const previousOrigin = process.env.HOME_ORIGIN;
  process.env.REVALIDATE_SECRET = "test-only-revalidate-secret";
  process.env.HOME_ORIGIN = "http://127.0.0.1:9";
  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.endsWith("/api/revalidate")) return new Response(null, { status: 404 });
    const request = new Request(url, init);
    const response = latestWritingRevalidateResponse(request, process.env, () => undefined);
    statuses.push(response.status);
    return response;
  };
  const slug = "revalidate-unpublish-draft";
  const clear = async () => {
    const existing = await payload.find({
      collection: "posts",
      depth: 0,
      draft: true,
      limit: 10,
      overrideAccess: true,
      where: { slug: { equals: slug } },
    });
    for (const doc of existing.docs) {
      await payload.delete({ collection: "posts", id: doc.id, overrideAccess: true });
    }
  };
  const publishedDocs = async () => {
    const result = await payload.find({
      collection: "posts",
      depth: 0,
      draft: false,
      limit: 10,
      overrideAccess: true,
      where: { and: [{ _status: { equals: "published" } }, { slug: { equals: slug } }] },
    });
    return result.docs;
  };
  try {
    await clear();
    const created = await payload.create({
      collection: "posts",
      draft: true,
      overrideAccess: true,
      data: {
        title: "Draft then live",
        slug,
        excerpt: "A public sentence.",
        content,
        _status: "draft",
      },
    });
    await payload.update({
      collection: "posts",
      id: created.id,
      draft: false,
      overrideAccess: true,
      data: { _status: "published" },
    });
    await payload.update({
      collection: "posts",
      id: created.id,
      draft: true,
      overrideAccess: true,
      data: { title: "Saved draft on a live post", _status: "draft" },
    });
    await waitForRevalidate();
    const before = await loadLatestPosts({
      fetchImpl: async () => Response.json({ docs: await publishedDocs() }),
    });
    assert.equal(before.some((post) => post.slug === slug), true);
    statuses.length = 0;
    const token = signSession(Buffer.from("ab".repeat(32), "hex"), Date.now());
    const unpublished = await patch(
      new Request(`http://localhost/cms/api/posts/${created.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: `snicol_session=${token}`,
        },
        body: JSON.stringify({ _status: "draft" }),
      }),
      { params: Promise.resolve({ slug: ["posts", String(created.id)] }) },
    );
    assert.equal(unpublished.status, 200);
    await waitForRevalidate();
    assert.deepEqual(statuses, [200]);
    const after = await loadLatestPosts({
      fetchImpl: async () => Response.json({ docs: await publishedDocs() }),
    });
    assert.deepEqual(
      after.map((post) => post.slug),
      [],
    );
  } finally {
    globalThis.fetch = previousFetch;
    if (previousSecret === undefined) delete process.env.REVALIDATE_SECRET;
    else process.env.REVALIDATE_SECRET = previousSecret;
    if (previousOrigin === undefined) delete process.env.HOME_ORIGIN;
    else process.env.HOME_ORIGIN = previousOrigin;
    await clear().catch(() => undefined);
  }
});
