import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { testDatabaseUrl } from "./test-database";

process.env.DATABASE_URL ??= testDatabaseUrl("payload_test");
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

function specifiers(value: unknown, found: string[] = []): string[] {
  if (typeof value === "string") {
    if (value.includes("#")) found.push(value);
    return found;
  }
  if (Array.isArray(value)) {
    for (const item of value) specifiers(item, found);
    return found;
  }
  if (typeof value === "object" && value !== null) {
    for (const nested of Object.values(value)) specifiers(nested, found);
  }
  return found;
}

function collectComponentPaths(value: unknown, paths: string[] = []): string[] {
  if (typeof value === "string") {
    paths.push(value);
    return paths;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectComponentPaths(item, paths);
    return paths;
  }
  if (typeof value === "object" && value !== null) {
    if ("path" in value && typeof value.path === "string") paths.push(value.path);
    else {
      for (const nested of Object.values(value)) collectComponentPaths(nested, paths);
    }
  }
  return paths;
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
  const components = collectComponentPaths(config.admin?.components);
  for (const path of components) {
    assert.ok(source.includes(path), `${path} is missing from the import map`);
  }
  for (const collection of config.collections) {
    for (const path of specifiers(collection.admin?.components)) {
      assert.ok(source.includes(path), `${path} is missing from the import map`);
    }
    for (const field of collection.fields) {
      if (typeof field !== "object" || field === null || !("admin" in field)) continue;
      const { admin } = field;
      if (typeof admin !== "object" || admin === null || !("components" in admin)) continue;
      for (const path of specifiers(admin.components)) {
        assert.ok(source.includes(path), `${path} is missing from the import map`);
      }
    }
  }
  assert.equal(config.admin?.components?.Nav, "/admin/collection-nav#CmsNav");
  assert.equal(config.admin?.components?.views?.account?.Component, "/admin/account#CmsAccountView");
  assert.equal(config.admin?.meta?.titleSuffix, "| snicol.com");
  assert.equal(config.admin?.meta?.defaultOGImageType, "off");
  assert.equal(config.admin?.meta?.openGraph?.siteName, "snicol.com");
  assert.deepEqual(config.admin?.meta?.robots, { follow: false, index: false });
  assert.equal(config.admin?.theme, "all");
});
