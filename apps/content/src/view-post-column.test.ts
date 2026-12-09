import assert from "node:assert/strict";
import { test } from "node:test";
import { withViewPostColumn } from "./view-post-column";
import { testDatabaseUrl } from "./test-database";

process.env.DATABASE_URL = testDatabaseUrl("payload_columns", "payload:payload_local_test");
process.env.PAYLOAD_SECRET = "test-only-payload-secret-not-for-production";
process.env.SNICOL_AUTH_SECRET = "ab".repeat(32);
process.env.VERCEL_ENV = "production";
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.REVALIDATE_SECRET;

const savedColumns = [
  { accessor: "title", active: true },
  { accessor: "_status", active: true },
  { accessor: "publishedAt", active: true },
];

test("view post is appended to a saved posts column list and left alone otherwise", () => {
  const added = withViewPostColumn({
    key: "collection-posts",
    value: { columns: savedColumns, sort: "-publishedAt" },
  });
  assert.deepEqual(added, {
    key: "collection-posts",
    value: {
      columns: [...savedColumns, { accessor: "viewPost", active: true }],
      sort: "-publishedAt",
    },
  });

  const again = withViewPostColumn(added);
  assert.equal(again, added);

  const other = { key: "collection-media", value: { columns: savedColumns } };
  assert.equal(withViewPostColumn(other), other);
});

test("a saved posts column preference gains view post on read and the stored row stays unchanged", async () => {
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const payload = await getPayload({ config });
  await payload.db.migrate();
  const user = await payload.create({
    collection: "users",
    overrideAccess: true,
    data: {
      email: "columns-admin@example.com",
      name: "Columns Admin",
      roles: ["admin"],
      sub: "columns-admin",
    },
  });
  const created = await payload.db.create({
    collection: "payload-preferences",
    data: {
      key: "collection-posts",
      user: { relationTo: "users", value: user.id },
      value: { columns: savedColumns, limit: 10 },
    },
  });
  const read = await payload.findByID({
    collection: "payload-preferences",
    id: created.id,
    depth: 0,
    overrideAccess: true,
  });
  assert.deepEqual(read.value, {
    columns: [...savedColumns, { accessor: "viewPost", active: true }],
    limit: 10,
  });
  const stored = await payload.db.findOne({
    collection: "payload-preferences",
    where: { id: { equals: created.id } },
  });
  const storedValue = stored && "value" in stored ? stored.value : undefined;
  assert.deepEqual(storedValue, { columns: savedColumns, limit: 10 });
  await payload.delete({ collection: "payload-preferences", id: created.id, overrideAccess: true });
  await payload.delete({ collection: "users", id: user.id, overrideAccess: true });
});
