import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { rm } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { signSession } from "../../../packages/auth/src/session";
import { testDatabaseUrl } from "./test-database";

const database = "payload_agent";
const secretHex = "cd".repeat(32);

process.env.DATABASE_URL = testDatabaseUrl(database, "payload:payload_local_test");
process.env.PAYLOAD_SECRET = "agent-key-test-secret-not-production";
process.env.SNICOL_AUTH_SECRET = secretHex;
process.env.VERCEL_ENV = "production";
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.DATABASE_URL_UNPOOLED;
delete process.env.REVALIDATE_SECRET;

function ensureDatabase() {
  const result = spawnSync(
    "psql",
    [
      testDatabaseUrl("payload_test", "payload:payload_local_test"),
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      `CREATE DATABASE ${database}`,
    ],
    { encoding: "utf8" },
  );
  if (result.status === 0) return;
  const detail = `${result.stderr}${result.stdout}`;
  if (detail.includes("already exists")) return;
  throw new Error(detail.trim() || "CREATE DATABASE failed");
}

function statusOf(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error && typeof error.status === "number") return error.status;
  return undefined;
}

async function expectStatus(status: number, run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    assert.equal(statusOf(error), status);
    return;
  }
  assert.fail(`expected status ${status}`);
}

function tokenOf(doc: unknown): string {
  if (typeof doc !== "object" || doc === null || !("token" in doc) || typeof doc.token !== "string") {
    throw new Error("create did not return a token");
  }
  if (!doc.token.startsWith("sk_live_")) throw new Error("create did not return a key");
  return doc.token;
}

function leaks(text: string, secret: string): boolean {
  return secret.length > 0 && text.includes(secret);
}

function isAddressInfo(value: string | AddressInfo | null): value is AddressInfo {
  return typeof value === "object" && value !== null && "port" in value;
}

function routeHandler(method: string) {
  switch (method) {
    case "DELETE":
      return routesDelete;
    case "GET":
      return routesGet;
    case "OPTIONS":
      return routesOptions;
    case "PATCH":
      return routesPatch;
    case "POST":
      return routesPost;
    case "PUT":
      return routesPut;
    default:
      return undefined;
  }
}

let routesDelete: typeof import("./app/(payload)/cms/api/[...slug]/route").DELETE;
let routesGet: typeof import("./app/(payload)/cms/api/[...slug]/route").GET;
let routesOptions: typeof import("./app/(payload)/cms/api/[...slug]/route").OPTIONS;
let routesPatch: typeof import("./app/(payload)/cms/api/[...slug]/route").PATCH;
let routesPost: typeof import("./app/(payload)/cms/api/[...slug]/route").POST;
let routesPut: typeof import("./app/(payload)/cms/api/[...slug]/route").PUT;

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("a key with the blog scope and blog update off gets 403 on media update", async () => {
  ensureDatabase();
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const payload = await getPayload({ config });
  const mediaDir = fileURLToPath(new URL("../media/", import.meta.url));
  let filename: string | undefined;
  try {
    await payload.db.migrate();
    const session = signSession(Buffer.from(secretHex, "hex"), Date.now());
    const { userForSession } = await import("./auth/strategy");
    const admin = await userForSession(payload, `snicol_session=${session}`);
    assert.ok(admin);
    const created = await payload.create({
      collection: "media",
      overrideAccess: false,
      user: admin,
      data: { alt: "Cover" },
      file: { data: png, mimetype: "image/png", name: `blog-update-off-${process.pid}.png`, size: png.length },
    });
    filename = created.filename ?? undefined;
    await expectStatus(403, () =>
      payload.update({
        collection: "media",
        id: created.id,
        overrideAccess: false,
        user: {
          kind: "api-key",
          scopes: ["blog"],
          permissions: {
            blog: { read: true, update: false },
            note: { read: false, update: false },
            journal: { read: false, update: false },
          },
        },
        data: { alt: "Changed" },
      }),
    );
    const stored = await payload.findByID({ collection: "media", id: created.id, depth: 0, overrideAccess: true });
    assert.equal(stored.alt, "Cover");
  } finally {
    if (filename) await rm(join(mediaDir, filename), { force: true });
  }
});

test("a new blog-only key gets 403 on note list, get and update", async () => {
  ensureDatabase();
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const { userForSession } = await import("./auth/strategy");
  const payload = await getPayload({ config });
  try {
    await payload.db.migrate();
    const session = signSession(Buffer.from(secretHex, "hex"), Date.now());
    const admin = await userForSession(payload, `snicol_session=${session}`);
    assert.ok(admin);
    const stamp = `${process.pid}-blog-only`;
    const key = await payload.create({
      collection: "api-keys",
      overrideAccess: false,
      user: admin,
      data: { name: "Blog only", prefix: "pending", scopes: ["blog"], tokenHash: "b".repeat(64) },
    });
    const saved = await payload.findByID({ collection: "api-keys", id: key.id, depth: 0, overrideAccess: true });
    assert.equal(saved.noteRead, true);
    assert.equal(saved.noteUpdate, true);
    const note = await payload.create({
      collection: "notes",
      overrideAccess: true,
      data: {
        title: "Hidden",
        slug: `blog-only-${stamp}`,
        content: {
          root: {
            children: [
              {
                children: [{ text: "Note.", type: "text", version: 1 }],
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
        },
      },
    });
    const user = {
      kind: "api-key",
      scopes: saved.scopes,
      permissions: {
        blog: { read: saved.blogRead === true, update: saved.blogUpdate === true },
        note: { read: true, update: true },
        journal: { read: saved.journalRead === true, update: saved.journalUpdate === true },
      },
    };
    await expectStatus(403, () => payload.find({ collection: "notes", depth: 0, overrideAccess: false, user }));
    await expectStatus(403, () => payload.findByID({ collection: "notes", id: note.id, depth: 0, overrideAccess: false, user }));
    await expectStatus(403, () =>
      payload.update({ collection: "notes", id: note.id, overrideAccess: false, user, data: { title: "Nope" } }),
    );
  } finally {
    /* The shared payload client stays open for the later HTTP test. */
  }
});

test("journal read stays off for a pre-migration key after the backfill", () => {
  const script = fileURLToPath(new URL("./api-key-backfill-check.ts", import.meta.url));
  const databaseUrl = testDatabaseUrl("payload_key_backfill", "payload:payload_local_test");
  const result = spawnSync(process.execPath, ["--import", "tsx", script], {
    encoding: "utf8",
    env: {
      DATABASE_URL: databaseUrl,
      DATABASE_URL_UNPOOLED: databaseUrl,
      NODE_ENV: "test",
      PATH: process.env.PATH ?? "",
      PAYLOAD_SECRET: "backfill-not-production",
      SNICOL_AUTH_SECRET: secretHex,
    },
  });
  assert.equal(result.stdout.includes("sk_live_"), false);
  assert.equal(result.stderr.includes("sk_live_"), false);
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`);
});

test("agent keys hash, scope, journal create, and revocation", async () => {
  ensureDatabase();
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const routes = await import("./app/(payload)/cms/api/[...slug]/route");
  routesDelete = routes.DELETE;
  routesGet = routes.GET;
  routesOptions = routes.OPTIONS;
  routesPatch = routes.PATCH;
  routesPost = routes.POST;
  routesPut = routes.PUT;
  const graphql = await import("./app/(payload)/cms/api/graphql/route");
  const { userForSession } = await import("./auth/strategy");
  const payload = await getPayload({ config });
  const stamp = `${process.pid}-${Date.now()}`;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const slug = url.pathname.replace(/^\/cms\/api\//, "").split("/").filter((part) => part.length > 0);
    const body = await readBody(req);
    const headers = new Headers();
    const authorization = req.headers.authorization;
    if (authorization) headers.set("authorization", authorization);
    const contentType = req.headers["content-type"];
    if (contentType) headers.set("content-type", contentType);
    const method = req.method ?? "GET";
    const request = new Request(url, {
      body: method === "GET" || method === "HEAD" || body.length === 0 ? undefined : new Uint8Array(body),
      headers,
      method,
    });
    const handler = routeHandler(method);
    if (!handler) {
      res.writeHead(405);
      res.end();
      return;
    }
    const response = await handler(request, { params: Promise.resolve({ slug }) });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!isAddressInfo(address)) throw new Error("test server did not bind");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const bin = fileURLToPath(new URL("../../../packages/content/src/bin.ts", import.meta.url));

  function snicol(args: readonly string[], secret: string) {
    return new Promise<{ status: number | null; stderr: string; stdout: string }>((resolve, reject) => {
      const child = spawn(process.execPath, [bin, ...args], {
        env: {
          NODE_ENV: "test",
          PATH: process.env.PATH ?? "",
          SNICOL_CONTENT_TOKEN: secret,
          SNICOL_CONTENT_URL: baseUrl,
        },
      });
      let stdout = "";
      let stderr = "";
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        stdout += chunk;
      });
      child.stderr.on("data", (chunk: string) => {
        stderr += chunk;
      });
      child.on("error", reject);
      child.on("close", (status) => {
        assert.equal(leaks(stdout, secret), false);
        assert.equal(leaks(stderr, secret), false);
        resolve({ status, stderr: stderr.split(secret).join("<redacted>"), stdout });
      });
    });
  }

  function view(stdout: string): { id: number; title: string; slug: string; body: string; excerpt: string | null } {
    const parsed: unknown = JSON.parse(stdout);
    if (typeof parsed !== "object" || parsed === null) throw new Error("not a document");
    if (!("id" in parsed) || typeof parsed.id !== "number") throw new Error("document has no id");
    if (!("title" in parsed) || typeof parsed.title !== "string") throw new Error("document has no title");
    if (!("slug" in parsed) || typeof parsed.slug !== "string") throw new Error("document has no slug");
    if (!("body" in parsed) || typeof parsed.body !== "string") throw new Error("document has no body");
    const excerpt = "excerpt" in parsed && typeof parsed.excerpt === "string" ? parsed.excerpt : null;
    return { id: parsed.id, title: parsed.title, slug: parsed.slug, body: parsed.body, excerpt };
  }

  try {
    await payload.db.migrate();
    const session = signSession(Buffer.from(secretHex, "hex"), Date.now());
    const admin = await userForSession(payload, `snicol_session=${session}`);
    assert.ok(admin);

    const created = await payload.create({
      collection: "api-keys",
      overrideAccess: false,
      user: admin,
      data: { name: "Agent", prefix: "pending", scopes: ["blog", "note", "journal"], tokenHash: "0".repeat(64) },
    });
    const token = tokenOf(created);
    const saved = await payload.findByID({ collection: "api-keys", id: created.id, depth: 0, overrideAccess: true });
    assert.equal(JSON.stringify(saved).includes(token), false);
    const hashed = await payload.find({
      collection: "api-keys",
      context: { readApiKeyHash: true },
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { id: { equals: created.id } },
    });
    const row = hashed.docs[0];
    assert.ok(row);
    assert.equal(row.tokenHash, createHash("sha256").update(token).digest("hex"));
    const prefix = row.prefix;
    assert.equal(typeof prefix, "string");
    if (typeof prefix !== "string") return;
    assert.equal(token.startsWith(prefix), true);
    assert.equal(prefix.length < token.length, true);

    const editor = await payload.create({
      collection: "users",
      overrideAccess: true,
      data: { email: `ed-${stamp}@example.com`, name: "Ed", roles: ["editor"], sub: `ed-${stamp}` },
    });
    await expectStatus(403, () =>
      payload.create({
        collection: "api-keys",
        overrideAccess: false,
        user: editor,
        data: { name: "nope", prefix: "pending", scopes: ["blog"], tokenHash: "1".repeat(64) },
      }),
    );
    await expectStatus(403, () =>
      payload.create({
        collection: "api-keys",
        overrideAccess: false,
        user: { id: created.id, kind: "api-key", roles: ["admin"], scopes: ["blog"] },
        data: { name: "nope", prefix: "pending", scopes: ["blog"], tokenHash: "1".repeat(64) },
      }),
    );

    const journalOnly = await payload.create({
      collection: "api-keys",
      overrideAccess: false,
      user: admin,
      data: { name: "Journal only", prefix: "pending", scopes: ["journal"], tokenHash: "2".repeat(64) },
    });
    const journalToken = tokenOf(journalOnly);
    const blogDenied = await fetch(`${baseUrl}/cms/api/posts?draft=false`, {
      body: JSON.stringify({
        _status: "published",
        content: { root: { children: [], direction: "ltr", format: "", indent: 0, type: "root", version: 1 } },
        excerpt: "No.",
        slug: `denied-${stamp}`,
        title: "Denied",
      }),
      headers: { authorization: `Bearer ${journalToken}`, "content-type": "application/json" },
      method: "POST",
    });
    assert.equal(blogDenied.status, 403);
    assert.match(blogDenied.headers.get("cache-control") ?? "", /private/);
    assert.match(blogDenied.headers.get("cache-control") ?? "", /no-store/);
    assert.match(blogDenied.headers.get("x-robots-tag") ?? "", /noindex/);
    assert.equal((await blogDenied.text()).includes(journalToken), false);

    const blogSlug = `cli-blog-${stamp}`;
    const createdBlog = await snicol(
      ["blog", "create", "--title", "Queueing theory", "--slug", blogSlug, "--excerpt", "Why queues grow.", "--body", "The first paragraph."],
      token,
    );
    assert.equal(createdBlog.status, 0, createdBlog.stderr);
    const blog = view(createdBlog.stdout);
    assert.equal(blog.slug, blogSlug);
    assert.equal(blog.body, "The first paragraph.");

    const listed = await snicol(["blog", "list"], token);
    assert.equal(listed.status, 0, listed.stderr);
    assert.match(listed.stdout, new RegExp(blogSlug));

    const updated = await snicol(["blog", "update", "--slug", blogSlug, "--title", "Queueing"], token);
    assert.equal(updated.status, 0, updated.stderr);
    assert.equal(view(updated.stdout).title, "Queueing");

    const fetched = await snicol(["blog", "get", "--id", String(blog.id)], token);
    assert.equal(fetched.status, 0, fetched.stderr);
    assert.equal(view(fetched.stdout).title, "Queueing");

    const noteSlug = `cli-note-${stamp}`;
    const createdNote = await snicol(["note", "create", "--title", "Pins", "--slug", noteSlug, "--body", "A private note."], token);
    assert.equal(createdNote.status, 0, createdNote.stderr);
    const note = view(createdNote.stdout);
    const noteList = await snicol(["note", "list"], token);
    assert.equal(noteList.status, 0, noteList.stderr);
    assert.match(noteList.stdout, new RegExp(noteSlug));
    const noteUpdate = await snicol(["note", "update", "--id", String(note.id), "--excerpt", "Pins and tags."], token);
    assert.equal(noteUpdate.status, 0, noteUpdate.stderr);
    assert.equal(view(noteUpdate.stdout).excerpt, "Pins and tags.");
    const noteGet = await snicol(["note", "get", "--slug", noteSlug], token);
    assert.equal(noteGet.status, 0, noteGet.stderr);
    assert.equal(view(noteGet.stdout).body, "A private note.");

    const journalSlug = `cli-journal-${stamp}`;
    const createdJournal = await snicol(
      ["journal", "create", "--title", "Tuesday", "--slug", journalSlug, "--body", "A private entry."],
      token,
    );
    assert.equal(createdJournal.status, 0, createdJournal.stderr);
    assert.equal(view(createdJournal.stdout).slug, journalSlug);
    for (const args of [
      ["journal", "list"],
      ["journal", "get", "--slug", journalSlug],
      ["journal", "update", "--slug", journalSlug, "--title", "Nope"],
    ]) {
      const refused = await snicol(args, token);
      assert.equal(refused.status, 3, refused.stderr);
      assert.match(refused.stderr, /403/);
    }
    const journalRead = await fetch(`${baseUrl}/cms/api/journal`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal(journalRead.status, 403, "journal read is off by default for a new key");
    assert.match(journalRead.headers.get("cache-control") ?? "", /private, no-store/);
    assert.match(journalRead.headers.get("x-robots-tag") ?? "", /noindex/);

    const readOff = await payload.create({
      collection: "api-keys",
      overrideAccess: false,
      user: admin,
      data: {
        name: "Read off",
        prefix: "pending",
        scopes: ["blog", "note", "journal"],
        tokenHash: "3".repeat(64),
        blogRead: false,
        blogUpdate: false,
        noteRead: true,
        noteUpdate: true,
        journalRead: true,
        journalUpdate: false,
      },
    });
    const readOffToken = tokenOf(readOff);
    const blogHidden = await fetch(`${baseUrl}/cms/api/posts?draft=false`, { headers: { authorization: `Bearer ${readOffToken}` } });
    assert.equal(blogHidden.status, 403, "403 without blog read");
    const noteVisible = await fetch(`${baseUrl}/cms/api/notes`, { headers: { authorization: `Bearer ${readOffToken}` } });
    assert.equal(noteVisible.status, 200, "note read succeeds when the key has it");
    const journalVisible = await fetch(`${baseUrl}/cms/api/journal`, { headers: { authorization: `Bearer ${readOffToken}` } });
    assert.equal(journalVisible.status, 200, "journal read succeeds when the key has it");
    const notePatch = await fetch(`${baseUrl}/cms/api/notes/${note.id}?depth=0`, {
      body: JSON.stringify({ excerpt: "Scoped update." }),
      headers: { authorization: `Bearer ${readOffToken}`, "content-type": "application/json" },
      method: "PATCH",
    });
    assert.equal(notePatch.status, 200, "note update succeeds when the key has it");
    const blogPatch = await fetch(`${baseUrl}/cms/api/posts/${blog.id}?depth=0&draft=false`, {
      body: JSON.stringify({ title: "No update" }),
      headers: { authorization: `Bearer ${readOffToken}`, "content-type": "application/json" },
      method: "PATCH",
    });
    assert.equal(blogPatch.status, 403, "403 without blog update");

    await payload.update({
      collection: "api-keys",
      id: readOff.id,
      overrideAccess: false,
      user: admin,
      data: { blogRead: true, blogUpdate: true, journalRead: false },
    });
    const blogVisible = await fetch(`${baseUrl}/cms/api/posts?draft=false`, { headers: { authorization: `Bearer ${readOffToken}` } });
    assert.equal(blogVisible.status, 200, "blog read succeeds when the key has it");
    const blogPatched = await fetch(`${baseUrl}/cms/api/posts/${blog.id}?depth=0&draft=false`, {
      body: JSON.stringify({ title: "Scoped title" }),
      headers: { authorization: `Bearer ${readOffToken}`, "content-type": "application/json" },
      method: "PATCH",
    });
    assert.equal(blogPatched.status, 200, "blog update succeeds when the key has it");
    const journalHiddenAgain = await fetch(`${baseUrl}/cms/api/journal`, { headers: { authorization: `Bearer ${readOffToken}` } });
    assert.equal(journalHiddenAgain.status, 403, "403 after journal read is turned off");
    await payload.update({
      collection: "api-keys",
      id: readOff.id,
      overrideAccess: false,
      user: admin,
      data: { noteRead: false },
    });
    const noteHidden = await fetch(`${baseUrl}/cms/api/notes`, { headers: { authorization: `Bearer ${readOffToken}` } });
    assert.equal(noteHidden.status, 403, "403 without note read");

    const dated = await snicol(
      ["blog", "create", "--title", "Dated", "--slug", `dated-${stamp}`, "--excerpt", "A date.", "--body", "Dated body.", "--date", "2026-03-15"],
      token,
    );
    assert.equal(dated.status, 0, dated.stderr);
    const datedId = view(dated.stdout).id;
    const datedPost = await payload.findByID({ collection: "posts", id: datedId, depth: 0, overrideAccess: true });
    assert.equal(typeof datedPost.publishedAt, "string");
    assert.equal(datedPost.publishedAt, "2026-03-15T12:00:00.000Z");
    const datedNote = await snicol(["note", "create", "--title", "Dated note", "--slug", `dated-note-${stamp}`, "--body", "Note.", "--date", "2026-04-02"], token);
    assert.equal(datedNote.status, 0, datedNote.stderr);
    const storedNote = await payload.findByID({ collection: "notes", id: view(datedNote.stdout).id, depth: 0, overrideAccess: true });
    assert.equal(storedNote.date, "2026-04-02T12:00:00.000Z");
    const datedJournal = await snicol(
      ["journal", "create", "--title", "Dated journal", "--slug", `dated-journal-${stamp}`, "--body", "Entry.", "--date", "2026-05-09"],
      token,
    );
    assert.equal(datedJournal.status, 0, datedJournal.stderr);
    const storedJournal = await payload.findByID({ collection: "journal", id: view(datedJournal.stdout).id, depth: 0, overrideAccess: true });
    assert.equal(storedJournal.date, "2026-05-09T12:00:00.000Z");
    const badDate = await snicol(
      ["blog", "create", "--title", "Bad", "--slug", `bad-${stamp}`, "--excerpt", "No.", "--body", "No.", "--date", "2026-02-31"],
      token,
    );
    assert.equal(badDate.status, 2, "bad --date exits 2");
    assert.match(badDate.stderr, /--date must be YYYY-MM-DD/);

    await payload.update({
      collection: "api-keys",
      id: created.id,
      overrideAccess: false,
      user: admin,
      data: { revoked: true },
    });
    await payload.update({
      collection: "api-keys",
      id: created.id,
      overrideAccess: false,
      user: admin,
      data: { revoked: false },
    });
    const stuck = await payload.findByID({ collection: "api-keys", id: created.id, depth: 0, overrideAccess: true });
    assert.equal(stuck.revoked, true);

    const revokedCall = await snicol(["blog", "list"], token);
    assert.equal(revokedCall.status, 3, revokedCall.stderr);
    assert.match(revokedCall.stderr, /401/);
    const revokedHttp = await fetch(`${baseUrl}/cms/api/posts`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal(revokedHttp.status, 401);
    assert.match(revokedHttp.headers.get("cache-control") ?? "", /private, no-store/);
    assert.match(revokedHttp.headers.get("x-robots-tag") ?? "", /noindex/);
    assert.equal((await revokedHttp.text()).includes(token), false);

    const graphqlDenied = await graphql.POST(new Request("http://127.0.0.1/cms/api/graphql", { headers: { authorization: `Bearer ${token}` } }));
    assert.equal(graphqlDenied.status, 401);
    assert.match(graphqlDenied.headers.get("cache-control") ?? "", /private, no-store/);
    assert.match(graphqlDenied.headers.get("x-robots-tag") ?? "", /noindex/);

    const hiddenKeys = await fetch(`${baseUrl}/cms/api/api-keys`);
    assert.equal(hiddenKeys.status, 403);
    assert.match(hiddenKeys.headers.get("cache-control") ?? "", /private, no-store/);
  } finally {
    server.close();
    const pool = "pool" in payload.db ? payload.db.pool : undefined;
    await payload.destroy();
    if (typeof pool === "object" && pool !== null && "end" in pool && typeof pool.end === "function") await pool.end();
  }
});
