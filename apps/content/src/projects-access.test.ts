import assert from "node:assert/strict";
import { test } from "node:test";
import { testDatabaseUrl } from "./test-database";

process.env.DATABASE_URL = testDatabaseUrl("payload_test", "payload:payload_local_test");
process.env.PAYLOAD_SECRET = "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET = "ab".repeat(32);
process.env.VERCEL_ENV = "production";
delete process.env.BLOB_READ_WRITE_TOKEN;

test("anonymous REST returns published projects and hides drafts", async () => {
  const { getPayload } = await import("payload");
  const { REST_GET, REST_POST } = await import("@payloadcms/next/routes");
  const { default: config } = await import("./payload.config");
  const payload = await getPayload({ config });
  try {
    await payload.db.migrate();
    const leftover = await payload.find({
      collection: "projects",
      depth: 0,
      draft: true,
      limit: 100,
      overrideAccess: true,
    });
    for (const doc of leftover.docs) {
      await payload.delete({ collection: "projects", id: doc.id, overrideAccess: true });
    }
    const { seedProjectsCollection } = await import("./seed");
    await seedProjectsCollection(payload);
    const seeded = await payload.find({
      collection: "projects",
      depth: 0,
      draft: false,
      limit: 20,
      overrideAccess: true,
      sort: "sortOrder",
      where: { _status: { equals: "published" } },
    });
    assert.deepEqual(
      seeded.docs.map((doc) => doc.slug),
      ["automated-insights", "design-system", "admin-console", "clabsi", "hcposh", "snicol-com", "nicol-family-story", "leisel-rose"],
    );
    await payload.create({
      collection: "projects",
      overrideAccess: true,
      draft: false,
      data: {
        title: "Published project access",
        slug: "projects-access-published",
        label: "Test, 2026",
        summary: "Visible.",
        did: "Visible work.",
        sortOrder: 90,
        _status: "published",
      },
    });
    await payload.create({
      collection: "projects",
      overrideAccess: true,
      draft: true,
      data: {
        title: "Draft project access",
        slug: "projects-access-draft",
        label: "Test, 2026",
        summary: "Hidden.",
        did: "Hidden work.",
        sortOrder: 91,
        _status: "draft",
      },
    });

    const GET = REST_GET(config);
    const POST = REST_POST(config);
    const response = await GET(new Request("http://localhost/cms/api/projects?draft=true"), {
      params: Promise.resolve({ slug: ["projects"] }),
    });
    assert.equal(response.status, 200);
    const body = await response.text();
    assert.match(body, /projects-access-published/);
    assert.doesNotMatch(body, /projects-access-draft/);

    const write = await POST(new Request("http://localhost/cms/api/projects", { method: "POST", body: "{}" }), {
      params: Promise.resolve({ slug: ["projects"] }),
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
