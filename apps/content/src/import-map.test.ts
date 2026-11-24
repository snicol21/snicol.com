import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

process.env.DATABASE_URL ??= "postgresql://payload@127.0.0.1:5432/payload_test";
process.env.PAYLOAD_SECRET ??= "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET ??= "ab".repeat(32);
process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_localtest_abc123";

const uploadHandler = "@payloadcms/storage-vercel-blob/client#VercelBlobClientUploadHandler";

function componentPath(component: unknown): string | undefined {
  if (typeof component === "string") return component;
  if (typeof component === "object" && component !== null && "path" in component) {
    const { path } = component;
    if (typeof path === "string") return path;
  }
  return undefined;
}

test("blob uploads cannot wrap the admin unless the handler is in the import map", async () => {
  const { default: configPromise } = await import("./payload.config");
  const config = await configPromise;
  const source = await readFile(new URL("./app/(payload)/cms/importMap.js", import.meta.url), "utf8");
  const providers = config.admin?.components?.providers ?? [];
  const paths = providers.map(componentPath).filter((path): path is string => path !== undefined);
  assert.ok(paths.includes(uploadHandler));
  for (const path of paths) {
    assert.ok(source.includes(path), `${path} is missing from the import map`);
  }
});
