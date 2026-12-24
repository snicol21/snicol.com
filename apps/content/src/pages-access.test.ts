import assert from "node:assert/strict";
import { test } from "node:test";
import { testDatabaseUrl } from "./test-database";

process.env.DATABASE_URL = testDatabaseUrl("payload_test", "payload:payload_local_test");
process.env.PAYLOAD_SECRET = "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET = "ab".repeat(32);
process.env.VERCEL_ENV = "production";
delete process.env.BLOB_READ_WRITE_TOKEN;

test("anonymous REST returns published pages and hides drafts", async () => {
  const { getPayload } = await import("payload");
  const { REST_GET, REST_POST } = await import("@payloadcms/next/routes");
  const { default: config } = await import("./payload.config");
  const payload = await getPayload({ config });
  try {
    await payload.db.migrate();
    const leftover = await payload.find({
      collection: "pages",
      depth: 0,
      draft: true,
      limit: 100,
      overrideAccess: true,
      where: { slug: { in: ["pages-access-published", "pages-access-draft"] } },
    });
    for (const doc of leftover.docs) {
      await payload.delete({ collection: "pages", id: doc.id, overrideAccess: true });
    }
    const { seedPagesCollection } = await import("./seed");
    await seedPagesCollection(payload);
    const seeded = await payload.find({
      collection: "pages",
      depth: 0,
      draft: false,
      limit: 5,
      overrideAccess: true,
      where: { slug: { equals: "about" }, _status: { equals: "published" } },
    });
    assert.equal(seeded.docs[0]?.slug, "about");
    await payload.create({
      collection: "pages",
      overrideAccess: true,
      draft: false,
      data: {
        title: "Published page access",
        slug: "pages-access-published",
        _status: "published",
      },
    });
    await payload.create({
      collection: "pages",
      overrideAccess: true,
      draft: true,
      data: {
        title: "Draft page access",
        slug: "pages-access-draft",
        _status: "draft",
      },
    });

    const GET = REST_GET(config);
    const POST = REST_POST(config);
    const response = await GET(new Request("http://localhost/cms/api/pages?draft=true"), {
      params: Promise.resolve({ slug: ["pages"] }),
    });
    assert.equal(response.status, 200);
    const body = await response.text();
    assert.match(body, /pages-access-published/);
    assert.doesNotMatch(body, /pages-access-draft/);
    assert.match(body, /"slug":"about"/);

    const write = await POST(new Request("http://localhost/cms/api/pages", { method: "POST", body: "{}" }), {
      params: Promise.resolve({ slug: ["pages"] }),
    });
    assert.equal(write.status, 403);
  } finally {
    const pool = "pool" in payload.db ? payload.db.pool : undefined;
    await payload.destroy();
    if (typeof pool === "object" && pool !== null && "end" in pool && typeof pool.end === "function") {
      await pool.end();
    }
  }
});
