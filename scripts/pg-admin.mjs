#!/usr/bin/env node
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(resolve(dirname(fileURLToPath(import.meta.url)), "../packages/auth/package.json"));
const { Client } = require("pg");

const databaseNamePattern = /^[a-z_][a-z0-9_]*$/;

export function localAdminUrl(env = process.env) {
  if (env.DATABASE_URL?.trim()) {
    const url = new URL(env.DATABASE_URL);
    url.pathname = "/payload_test";
    return url.toString();
  }
  const port = env.SNICOL_TEST_DB_PORT ?? env.PGPORT ?? "5432";
  if (!/^\d+$/.test(port)) throw new Error(`Postgres port ${port} is not a port`);
  return `postgresql://payload:payload_local_test@127.0.0.1:${port}/payload_test`;
}

function assertLocalUrl(connectionString) {
  const host = new URL(connectionString).hostname;
  assert.ok(host === "127.0.0.1" || host === "localhost", `refusing non-local database host ${host}`);
}

function assertDatabaseName(name) {
  assert.match(name, databaseNamePattern, `database name ${name} is not a simple identifier`);
}

async function withClient(connectionString, run) {
  assertLocalUrl(connectionString);
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

export async function canConnect(connectionString = localAdminUrl()) {
  try {
    await withClient(connectionString, (client) => client.query("SELECT 1"));
    return true;
  } catch {
    return false;
  }
}

export async function ensureDatabase(name, adminUrl = localAdminUrl()) {
  assertDatabaseName(name);
  await withClient(adminUrl, async (client) => {
    const listed = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (listed.rowCount === 0) {
      await client.query(`CREATE DATABASE ${name}`);
    }
  });
}

export async function ensureDatabases(names, adminUrl = localAdminUrl()) {
  for (const name of names) await ensureDatabase(name, adminUrl);
}

export async function query(connectionString, text, values = []) {
  return withClient(connectionString, (client) => client.query(text, values));
}

export async function seedTimingCover(connectionString = process.env.DATABASE_URL ?? localAdminUrl()) {
  await query(
    connectionString,
    `INSERT INTO posts (title, slug, excerpt, content, published_at, author, _status)
     SELECT
       'Local timing cover',
       'local-timing-cover',
       'A short post for the cache check.',
       '{"root":{"type":"root","format":"","indent":0,"version":1,"children":[{"type":"paragraph","format":"","indent":0,"version":1,"children":[{"text":"A measured sentence about local timing.","type":"text","version":1}],"direction":"ltr"}],"direction":"ltr"}}'::jsonb,
       now(),
       'Spencer Nicol',
       'published'
     WHERE NOT EXISTS (SELECT 1 FROM posts WHERE slug = 'local-timing-cover')`,
  );
}

export async function seedWritingSamples(connectionString) {
  const content =
    '{"root":{"type":"root","children":[{"type":"paragraph","children":[{"type":"text","text":"FAKE DEMO.","version":1}],"direction":"ltr","format":"","indent":0,"version":1}],"direction":"ltr","format":"","indent":0,"version":1}}';
  const excerpt = "The lede sits under the title and must stay clear of the mark.";
  const rows = [
    ["notes", "fake-demo-note-mark", "Field notes from the late train home"],
    ["journal", "fake-demo-journal-mark", "A journal entry about the long walk back"],
  ];
  for (const [table, slug, title] of rows) {
    assertDatabaseName(table);
    await query(
      connectionString,
      `INSERT INTO ${table} (title, slug, excerpt, content, date, updated_at, created_at)
       VALUES ($1, $2, $3, $4::jsonb, now(), now(), now())
       ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, excerpt = EXCLUDED.excerpt, content = EXCLUDED.content`,
      [title, slug, excerpt, content],
    );
  }
}

async function main(argv) {
  const command = argv[2];
  if (command === "create") {
    const names = argv.slice(3);
    assert.ok(names.length > 0, "usage: pg-admin.mjs create <database>...");
    await ensureDatabases(names);
    return;
  }
  if (command === "seed-timing-cover") {
    await seedTimingCover();
    return;
  }
  throw new Error("usage: pg-admin.mjs <create|seed-timing-cover>");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main(process.argv);
}
