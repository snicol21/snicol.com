import assert from "node:assert/strict";
import { test } from "node:test";
import { testDatabaseUrl } from "./test-database";

process.env.DATABASE_URL = testDatabaseUrl("payload_test", "payload:payload_local_test");
process.env.PAYLOAD_SECRET = "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET = "ab".repeat(32);
process.env.VERCEL_ENV = "production";
delete process.env.BLOB_READ_WRITE_TOKEN;

test("anonymous REST returns published TIL notes and a public Now global", async () => {
  const { getPayload } = await import("payload");
  const { REST_GET, REST_POST } = await import("@payloadcms/next/routes");
  const { default: config } = await import("./payload.config");
  const payload = await getPayload({ config });
  try {
    await payload.db.migrate();
    const existing = await payload.find({
      collection: "til",
      depth: 0,
      draft: true,
      limit: 20,
      overrideAccess: true,
      where: { slug: { in: ["til-access-published", "til-access-draft"] } },
    });
    for (const doc of existing.docs) {
      await payload.delete({ collection: "til", id: doc.id, overrideAccess: true });
    }
    await payload.create({
      collection: "til",
      overrideAccess: true,
      draft: false,
      data: {
        title: "Published TIL access",
        slug: "til-access-published",
        body: "Visible.",
        publishedAt: "2026-01-16T12:00:00.000Z",
        _status: "published",
      },
    });
    await payload.create({
      collection: "til",
      overrideAccess: true,
      draft: true,
      data: {
        title: "Draft TIL access",
        slug: "til-access-draft",
        body: "Hidden.",
        _status: "draft",
      },
    });

    const GET = REST_GET(config);
    const POST = REST_POST(config);
    const tilResponse = await GET(new Request("http://localhost/cms/api/til?draft=true"), {
      params: Promise.resolve({ slug: ["til"] }),
    });
    assert.equal(tilResponse.status, 200);
    const tilBody = await tilResponse.text();
    assert.match(tilBody, /til-access-published/);
    assert.doesNotMatch(tilBody, /til-access-draft/);

    const nowResponse = await GET(new Request("http://localhost/cms/api/globals/now"), {
      params: Promise.resolve({ slug: ["globals", "now"] }),
    });
    assert.equal(nowResponse.status, 200);

    const usesResponse = await GET(new Request("http://localhost/cms/api/globals/uses"), {
      params: Promise.resolve({ slug: ["globals", "uses"] }),
    });
    assert.equal(usesResponse.status, 200);

    const resumeResponse = await GET(new Request("http://localhost/cms/api/globals/resume"), {
      params: Promise.resolve({ slug: ["globals", "resume"] }),
    });
    assert.equal(resumeResponse.status, 200);

    const writeTil = await POST(new Request("http://localhost/cms/api/til", { method: "POST", body: "{}" }), {
      params: Promise.resolve({ slug: ["til"] }),
    });
    assert.equal(writeTil.status, 403);

    const notesResponse = await GET(new Request("http://localhost/cms/api/notes"), {
      params: Promise.resolve({ slug: ["notes"] }),
    });
    assert.equal(notesResponse.status, 403);
  } finally {
    const pool = "pool" in payload.db ? payload.db.pool : undefined;
    await payload.destroy();
    if (typeof pool === "object" && pool !== null && "end" in pool && typeof pool.end === "function") {
      await pool.end();
    }
  }
});
