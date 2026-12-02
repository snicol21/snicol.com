import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-postgres";
import { mintApiKey } from "./api-key";
import { migrations } from "./migrations/index";

function isMigrateArgs(value: unknown): value is MigrateUpArgs & MigrateDownArgs {
  if (typeof value !== "object" || value === null) return false;
  if (!("db" in value) || typeof value.db !== "object" || value.db === null) return false;
  if (!("execute" in value.db) || typeof value.db.execute !== "function") return false;
  if (!("payload" in value) || typeof value.payload !== "object" || value.payload === null) return false;
  return "req" in value;
}

const database = "payload_key_backfill";

function localBackfillUrls(value: string): { readonly admin: string; readonly app: string; readonly owner: string } {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("refusing to run the backfill check against this database");
  }
  const postgres = parsed.protocol === "postgresql:" || parsed.protocol === "postgres:";
  const local = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  if (!postgres || !local || parsed.pathname !== `/${database}`) {
    throw new Error("refusing to run the backfill check against this database");
  }
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(parsed.username)) {
    throw new Error("refusing to run the backfill check against this database");
  }
  const admin = new URL(parsed.href);
  admin.pathname = "/payload_test";
  return { admin: admin.href, app: parsed.href, owner: parsed.username };
}

const urls = localBackfillUrls(process.env.DATABASE_URL ?? "");
const url = urls.app;

function psql(databaseUrl: string, sql: string): string {
  const result = spawnSync("psql", [databaseUrl, "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", sql], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr.trim() || "psql failed");
  return result.stdout.trim();
}

const adminUrl = urls.admin;
psql(adminUrl, `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${database}' AND pid <> pg_backend_pid()`);
psql(adminUrl, `DROP DATABASE IF EXISTS ${database}`);
psql(adminUrl, `CREATE DATABASE ${database} OWNER ${urls.owner}`);

const legacy = mintApiKey();
const journalOnly = mintApiKey();

const { getPayload } = await import("payload");
const { default: config } = await import("./payload.config");
const payload = await getPayload({ config });
const latest = migrations.at(-1);
if (!latest || latest.name !== "20261202_032036_api_key_permissions") {
  throw new Error(`unexpected last migration ${latest?.name ?? "none"}`);
}
await payload.db.migrate({
  migrations: migrations.slice(0, -1).map((migration) => ({
    name: migration.name,
    up: async (args: unknown) => {
      if (!isMigrateArgs(args)) throw new Error("migration up args were incomplete");
      await migration.up(args);
    },
    down: async (args: unknown) => {
      if (!isMigrateArgs(args)) throw new Error("migration down args were incomplete");
      await migration.down(args);
    },
  })),
});

function insertKey(name: string, prefix: string, tokenHash: string, scopes: readonly ("blog" | "note" | "journal")[]): void {
  const scopeRows = scopes
    .map((scope, index) => `SELECT ${index + 1}, id, '${scope}'::"enum_api_keys_scopes" FROM inserted`)
    .join(" UNION ALL ");
  psql(
    url,
    `WITH inserted AS (INSERT INTO api_keys (name, prefix, token_hash, revoked) VALUES ('${name}', '${prefix}', '${tokenHash}', false) RETURNING id) INSERT INTO api_keys_scopes ("order", parent_id, value) ${scopeRows}`,
  );
}

insertKey("Legacy", legacy.prefix, legacy.tokenHash, ["blog", "note", "journal"]);
insertKey("Journal only", journalOnly.prefix, journalOnly.tokenHash, ["journal"]);
await payload.db.migrate();

function flags(tokenHash: string): string {
  return psql(
    url,
    `SELECT blog_read::text || ',' || blog_update::text || ',' || note_read::text || ',' || note_update::text || ',' || journal_read::text || ',' || journal_update::text FROM api_keys WHERE token_hash = '${tokenHash}'`,
  );
}

assert.equal(flags(legacy.tokenHash), "true,true,true,true,false,false");
assert.equal(flags(journalOnly.tokenHash), "false,false,false,false,false,false");

const routes = await import("./app/(payload)/cms/api/[...slug]/route");

async function call(method: "GET" | "POST", slug: string[], token: string, body?: unknown): Promise<number> {
  const request = new Request(`http://127.0.0.1/cms/api/${slug.join("/")}`, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    method,
  });
  const handler = method === "GET" ? routes.GET : routes.POST;
  const response = await handler(request, { params: Promise.resolve({ slug }) });
  await response.arrayBuffer();
  return response.status;
}

const content = {
  root: {
    children: [
      {
        children: [{ text: "Entry.", type: "text", version: 1 }],
        direction: "ltr",
        format: "",
        indent: 0,
        type: "paragraph",
        version: 1,
      },
    ],
    direction: "ltr",
    format: "",
    indent: 0,
    type: "root",
    version: 1,
  },
};

assert.equal(await call("GET", ["journal"], legacy.token), 403);
assert.equal(await call("GET", ["posts"], legacy.token), 200);
assert.equal(await call("GET", ["notes"], legacy.token), 200);
assert.equal(await call("GET", ["posts"], journalOnly.token), 403);
assert.equal(await call("GET", ["journal"], journalOnly.token), 403);
assert.equal(
  await call("POST", ["journal"], journalOnly.token, {
    content,
    slug: "backfill-entry",
    title: "Backfill",
  }),
  201,
);

const pool = "pool" in payload.db ? payload.db.pool : undefined;
await payload.destroy();
if (typeof pool === "object" && pool !== null && "end" in pool && typeof pool.end === "function") await pool.end();
process.stdout.write("ok\n");
