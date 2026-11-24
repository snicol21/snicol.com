import assert from "node:assert/strict";
import { test } from "node:test";
import type { Post } from "./payload-types";

process.env.DATABASE_URL = "postgresql://payload@127.0.0.1:5432/payload_test";
process.env.PAYLOAD_SECRET = "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET = "ab".repeat(32);
process.env.VERCEL_ENV = "production";
delete process.env.BLOB_READ_WRITE_TOKEN;

const publishedSlug = "lockdown-published-post";
const draftSlug = "lockdown-draft-post";

function body(text: string): Post["content"] {
  return {
    root: {
      type: "root",
      children: [
        {
          type: "paragraph",
          version: 1,
          children: [{ type: "text", text, version: 1 }],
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
}

test("anonymous REST returns published posts only and GraphQL is not the access path", async () => {
  const { getPayload } = await import("payload");
  const { REST_GET, REST_POST } = await import("@payloadcms/next/routes");
  const { default: config } = await import("./payload.config");
  const payload = await getPayload({ config });
  try {
  await payload.db.migrate();

  const existing = await payload.find({
    collection: "posts",
    depth: 0,
    draft: true,
    limit: 100,
    overrideAccess: true,
  });
  for (const doc of existing.docs) {
    await payload.delete({ collection: "posts", id: doc.id, overrideAccess: true });
  }

  await payload.create({
    collection: "posts",
    overrideAccess: true,
    draft: false,
    data: {
      title: "FAKE DEMO: Published lockdown post",
      slug: publishedSlug,
      excerpt: "FAKE DEMO. Published.",
      content: body("FAKE DEMO. Published body."),
      publishedAt: "2026-01-15T12:00:00.000Z",
      _status: "published",
    },
  });
  await payload.create({
    collection: "posts",
    overrideAccess: true,
    draft: true,
    data: {
      title: "FAKE DEMO DRAFT: Hidden lockdown post",
      slug: draftSlug,
      excerpt: "FAKE DEMO DRAFT. Hidden.",
      content: body("FAKE DEMO DRAFT. Hidden body."),
      _status: "draft",
    },
  });

  const hidden = await payload.find({
    collection: "posts",
    depth: 0,
    draft: true,
    overrideAccess: false,
  });
  assert.equal(hidden.docs.some((doc) => doc.slug === draftSlug), false);
  assert.equal(hidden.docs.some((doc) => doc.slug === publishedSlug), true);

  const GET = REST_GET(config);
  const POST = REST_POST(config);
  const postsResponse = await GET(new Request("http://localhost/cms/api/posts?draft=true"), {
    params: Promise.resolve({ slug: ["posts"] }),
  });
  assert.equal(postsResponse.status, 200);
  const postsBody = await postsResponse.text();
  assert.match(postsBody, /lockdown-published-post/);
  assert.doesNotMatch(postsBody, /lockdown-draft-post/);
  assert.doesNotMatch(postsBody, /"_status":"draft"/);

  const usersResponse = await GET(new Request("http://localhost/cms/api/users"), {
    params: Promise.resolve({ slug: ["users"] }),
  });
  assert.equal(usersResponse.status, 403);

  const writeResponse = await POST(new Request("http://localhost/cms/api/posts", { method: "POST", body: "{}" }), {
    params: Promise.resolve({ slug: ["posts"] }),
  });
  assert.equal(writeResponse.status, 403);
  } finally {
    const pool = "pool" in payload.db ? payload.db.pool : undefined;
    await payload.destroy();
    if (typeof pool === "object" && pool !== null && "end" in pool && typeof pool.end === "function") {
      await pool.end();
    }
  }
});
