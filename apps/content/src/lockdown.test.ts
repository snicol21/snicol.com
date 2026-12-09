import assert from "node:assert/strict";
import { test } from "node:test";
import type { Post } from "./payload-types";
import { testDatabaseUrl } from "./test-database";

process.env.DATABASE_URL = testDatabaseUrl("payload_test");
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

  const { publishBigOPost } = await import("./content/big-o-post");
  await publishBigOPost(payload);
  const migrated = await payload.find({
    collection: "posts",
    depth: 0,
    draft: true,
    limit: 1,
    overrideAccess: true,
    where: { slug: { equals: "big-o-notation" } },
  });
  assert.equal(migrated.docs.length, 1);
  const article = migrated.docs[0];
  if (!article) throw new Error("missing Big O post");
  assert.equal(article.title, "Big O Notation");
  assert.equal(article.author, "Spencer Nicol");
  assert.equal(article._status, "published");
  assert.equal(article.publishedAt, "2023-03-29T00:00:00.000Z");
  const headings: string[] = [];
  const code: string[] = [];
  const bullets: string[] = [];
  const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
  const plain = (node: unknown): string => {
    if (!isRecord(node)) return "";
    if (typeof node.text === "string") return node.text;
    return Array.isArray(node.children) ? node.children.map(plain).join("") : "";
  };
  const visit = (node: unknown) => {
    if (!isRecord(node)) return;
    if (node.type === "heading" && node.tag === "h2") headings.push(plain(node));
    if (node.type === "listitem") bullets.push(plain(node));
    if (node.type === "block" && isRecord(node.fields) && node.fields.blockType === "Code" && typeof node.fields.code === "string") {
      code.push(node.fields.code);
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) visit(child);
    }
  };
  visit("root" in article.content && article.content.root ? article.content.root : article.content);
  assert.ok(headings.includes("Constant Time Complexity"));
  assert.ok(bullets.includes("The number of operations is constant."));
  assert.equal(code.filter((block) => block.includes("public static int add(int a, int b)")).length, 1);
  assert.equal(code.length, 5);

  await payload.update({
    collection: "posts",
    id: article.id,
    draft: false,
    overrideAccess: true,
    data: { title: "Edited in the CMS" },
  });
  assert.equal(await publishBigOPost(payload), "exists");
  const kept = await payload.findByID({ collection: "posts", id: article.id, draft: true, overrideAccess: true });
  assert.equal(kept.title, "Edited in the CMS");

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
