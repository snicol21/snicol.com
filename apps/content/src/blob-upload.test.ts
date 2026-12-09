import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAuthSecret } from "../../../packages/auth/src/config";
import { sessionCookieName, signSession } from "../../../packages/auth/src/session";
import { testDatabaseUrl } from "./test-database";

process.env.DATABASE_URL = testDatabaseUrl("payload_test");
process.env.PAYLOAD_SECRET = "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET = "ab".repeat(32);
process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_localtest_abc123";

const uploadUrl = "http://localhost/cms/api/vercel-blob-client-upload-route?issue-client-upload=1";

function isIssuedUpload(value: unknown): value is { readonly filename: string; readonly pathname: string } {
  if (typeof value !== "object" || value === null) return false;
  if (!("filename" in value) || !("pathname" in value)) return false;
  return typeof value.filename === "string" && typeof value.pathname === "string";
}

function sessionCookie(): string {
  const secret = parseAuthSecret(process.env.SNICOL_AUTH_SECRET);
  if (!secret) throw new Error("test auth secret did not parse");
  return `${sessionCookieName}=${signSession(secret, Date.now())}`;
}

function uploadRequest(cookie?: string): Request {
  const headers = new Headers({ "content-type": "application/json" });
  if (cookie) headers.set("cookie", cookie);
  return new Request(uploadUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      collectionSlug: "media",
      filename: "cover.png",
      mimeType: "image/png",
    }),
  });
}

test("a fake blob token can issue a client upload once the storage columns exist", async () => {
  const { getPayload } = await import("payload");
  const { REST_POST } = await import("@payloadcms/next/routes");
  const { default: config } = await import("./payload.config");
  const payload = await getPayload({ config });
  const pool = "pool" in payload.db ? payload.db.pool : undefined;
  const causes: string[] = [];
  const logError = payload.logger.error.bind(payload.logger);
  const remember = (error: unknown): void => {
    if (!(error instanceof Error)) return;
    causes.push(error.message);
    if ("cause" in error) remember(error.cause);
  };
  payload.logger.error = (error: unknown) => {
    remember(error);
    logError(error);
  };

  try {
    await payload.db.migrate();
    const columns = await payload.db.pool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'media'
         AND column_name IN ('prefix', '_objectkey')`,
    );
    assert.deepEqual(
      columns.rows.map((row) => row.column_name).sort(),
      ["_objectkey", "prefix"],
    );

    const POST = REST_POST(config);
    const params = { params: Promise.resolve({ slug: ["vercel-blob-client-upload-route"] }) };
    const anonymous = await POST(uploadRequest(), params);
    assert.equal(anonymous.status, 403, await anonymous.text());

    const issued = await POST(uploadRequest(sessionCookie()), params);
    const issuedText = await issued.text();
    assert.equal(issued.status, 200, issuedText);
    assert.equal(issuedText.includes("vercel_blob_rw_"), false);
    const issuedBody: unknown = JSON.parse(issuedText);
    assert.equal(isIssuedUpload(issuedBody), true);
    if (!isIssuedUpload(issuedBody)) return;
    assert.equal(issuedBody.filename, "cover.png");
    assert.equal(issuedBody.pathname.endsWith("/cover.png"), true);
    const found = await payload.find({ collection: "media", depth: 0, limit: 1, overrideAccess: true });
    assert.equal(Array.isArray(found.docs), true);

    await payload.db.pool.query(`ALTER TABLE "media" DROP COLUMN "_objectkey"`);
    const failed = await POST(uploadRequest(sessionCookie()), params);
    const failedText = await failed.text();
    assert.equal(failed.status, 500, failedText);
    assert.equal(failedText, '{"errors":[{"message":"Something went wrong."}]}');
    assert.equal(failedText.includes("vercel_blob_rw_"), false);
    assert.ok(
      causes.some((message) => message.includes('column "_objectkey" does not exist')),
      causes.join("\n"),
    );
    const stillAnonymous = await POST(uploadRequest(), params);
    assert.equal(stillAnonymous.status, 403, await stillAnonymous.text());
  } finally {
    if (typeof pool === "object" && pool !== null && "query" in pool && typeof pool.query === "function") {
      await pool.query(`ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "_objectkey" varchar`);
    }
    await payload.destroy();
    if (typeof pool === "object" && pool !== null && "end" in pool && typeof pool.end === "function") {
      await pool.end();
    }
  }
});
