import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { signSession } from "../../../packages/auth/src/session";
import type { Post } from "./payload-types";
import { testDatabaseUrl } from "./test-database";

const database = "payload_private";
const secretHex = "ef".repeat(32);

process.env.DATABASE_URL = testDatabaseUrl(database, "payload:payload_local_test");
process.env.PAYLOAD_SECRET = "private-access-test-secret-not-production";
process.env.SNICOL_AUTH_SECRET = secretHex;
process.env.VERCEL_ENV = "production";
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.DATABASE_URL_UNPOOLED;
delete process.env.REVALIDATE_SECRET;

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function body(text: string, uploadId?: number): Post["content"] {
  const children: Post["content"]["root"]["children"] = [
    {
      type: "paragraph",
      version: 1,
      children: [{ type: "text", text, version: 1 }],
      direction: "ltr",
      format: "",
      indent: 0,
    },
  ];
  if (uploadId !== undefined) {
    children.push({
      type: "upload",
      version: 1,
      children: [],
      direction: null,
      format: "",
      indent: 0,
      relationTo: "media",
      value: uploadId,
    });
  }
  return {
    root: {
      type: "root",
      children,
      direction: "ltr",
      format: "",
      indent: 0,
      version: 1,
    },
  };
}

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
  if (typeof error === "object" && error !== null && "status" in error && typeof error.status === "number") {
    return error.status;
  }
  return undefined;
}

async function expectStatus(status: number, run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    assert.equal(statusOf(error), status, error instanceof Error ? error.message : "access error");
    return;
  }
  assert.fail(`expected status ${status}`);
}

test("private collections and media files follow the access rules", async () => {
  ensureDatabase();
  const { getPayload } = await import("payload");
  const { default: config } = await import("./payload.config");
  const { GET } = await import("./app/(payload)/cms/api/[...slug]/route");
  const { userForSession } = await import("./auth/strategy");
  const payload = await getPayload({ config });
  const mediaDir = fileURLToPath(new URL("../media/", import.meta.url));
  const createdFiles: string[] = [];
  const stamp = `${process.pid}-${Date.now()}`;
  try {
    await payload.db.migrate();
    const token = signSession(Buffer.from(secretHex, "hex"), Date.now());
    const cookie = `snicol_session=${token}`;
    const admin = await userForSession(payload, cookie);
    assert.ok(admin);
    assert.deepEqual(admin.roles, ["admin"]);

    async function upload(name: string, alt: string) {
      const file = await payload.create({
        collection: "media",
        overrideAccess: true,
        data: { alt },
        file: { data: png, mimetype: "image/png", name, size: png.length },
      });
      if (file.filename) createdFiles.push(file.filename);
      return file;
    }

    const publishedCover = await upload(`published-cover-${stamp}.png`, "Published cover");
    const draftCover = await upload(`draft-cover-${stamp}.png`, "Draft cover");
    const draftOnlyCover = await upload(`draft-only-cover-${stamp}.png`, "Draft only cover");
    const noteCover = await upload(`note-cover-${stamp}.png`, "Note cover");
    const inlineCover = await upload(`inline-cover-${stamp}.png`, "Inline cover");
    const unreferenced = await upload(`unreferenced-${stamp}.png`, "Unreferenced");

    const published = await payload.create({
      collection: "posts",
      overrideAccess: true,
      draft: false,
      data: {
        title: "Published media host",
        slug: `published-media-host-${stamp}`,
        excerpt: "Public.",
        content: body("Public body."),
        cover: publishedCover.id,
        _status: "published",
      },
    });
    await payload.update({
      collection: "posts",
      id: published.id,
      draft: true,
      overrideAccess: true,
      data: { cover: draftCover.id },
    });
    await payload.create({
      collection: "posts",
      overrideAccess: true,
      draft: true,
      data: {
        title: "Draft only media host",
        slug: `draft-only-media-host-${stamp}`,
        excerpt: "Hidden.",
        content: body("Hidden body."),
        cover: draftOnlyCover.id,
        _status: "draft",
      },
    });
    await payload.create({
      collection: "posts",
      overrideAccess: true,
      draft: false,
      data: {
        title: "Inline media host",
        slug: `inline-media-host-${stamp}`,
        excerpt: "Public inline.",
        content: body("Public inline.", inlineCover.id),
        _status: "published",
      },
    });

    const note = await payload.create({
      collection: "notes",
      overrideAccess: false,
      user: admin,
      data: {
        title: "Private note",
        slug: `private-note-${stamp}`,
        excerpt: "Signed in only.",
        content: body("Note body."),
        cover: noteCover.id,
      },
    });
    const journal = await payload.create({
      collection: "journal",
      overrideAccess: false,
      user: { kind: "api-key", scopes: ["journal"] },
      data: {
        title: "Key entry",
        slug: `key-entry-${stamp}`,
        excerpt: "Created by a key.",
        content: body("Journal body."),
      },
    });
    await expectStatus(403, () =>
      payload.find({ collection: "journal", overrideAccess: false, user: { kind: "api-key" } }),
    );
    await expectStatus(403, () =>
      payload.findByID({ collection: "journal", id: journal.id, overrideAccess: false, user: { kind: "api-key" } }),
    );
    await expectStatus(403, () =>
      payload.update({
        collection: "journal",
        id: journal.id,
        overrideAccess: false,
        user: { kind: "api-key", scopes: ["journal"] },
        data: { title: "Changed" },
      }),
    );
    await expectStatus(403, () =>
      payload.delete({ collection: "journal", id: journal.id, overrideAccess: false, user: { kind: "api-key" } }),
    );
    await expectStatus(403, () =>
      payload.create({
        collection: "notes",
        overrideAccess: false,
        user: { kind: "api-key", scopes: ["journal"] },
        data: {
          title: "No",
          slug: `key-note-${stamp}`,
          content: body("No."),
        },
      }),
    );
    await expectStatus(403, () =>
      payload.find({ collection: "notes", overrideAccess: false, user: { roles: ["editor"] } }),
    );
    const kept = await payload.findByID({
      collection: "journal",
      id: journal.id,
      overrideAccess: false,
      user: admin,
    });
    assert.equal(kept.title, "Key entry");

    async function fileStatus(filename: string | null | undefined, withSession = false): Promise<Response> {
      assert.ok(filename);
      const headers = new Headers();
      if (withSession) headers.set("cookie", cookie);
      return GET(new Request(`http://localhost/cms/api/media/file/${filename}`, { headers }), {
        params: Promise.resolve({ slug: ["media", "file", filename] }),
      });
    }

    const publishedFile = await fileStatus(publishedCover.filename);
    assert.equal(publishedFile.status, 200, "published cover");
    assert.doesNotMatch(publishedFile.headers.get("cache-control") ?? "", /no-store/);
    const inlineFile = await fileStatus(inlineCover.filename);
    assert.equal(inlineFile.status, 200, "inline published media");
    for (const [file, label] of [
      [draftCover, "draft replacement"],
      [draftOnlyCover, "draft only"],
      [noteCover, "note cover"],
      [unreferenced, "unreferenced"],
    ] as const) {
      const response = await fileStatus(file.filename);
      assert.equal(response.status, 403, label);
      assert.match(response.headers.get("cache-control") ?? "", /private/);
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
      const signedIn = await fileStatus(file.filename, true);
      assert.equal(signedIn.status, 200, `${label} with session`);
      assert.match(signedIn.headers.get("cache-control") ?? "", /no-store/);
    }

    const notesResponse = await GET(new Request("http://localhost/cms/api/notes"), {
      params: Promise.resolve({ slug: ["notes"] }),
    });
    assert.equal(notesResponse.status, 403);
    assert.match(notesResponse.headers.get("cache-control") ?? "", /private/);
    assert.match(notesResponse.headers.get("cache-control") ?? "", /no-store/);
    const notesBody = await notesResponse.text();
    assert.doesNotMatch(notesBody, /Private note/);
    const signedNotes = await GET(new Request("http://localhost/cms/api/notes", { headers: { cookie } }), {
      params: Promise.resolve({ slug: ["notes"] }),
    });
    assert.equal(signedNotes.status, 200);
    assert.match(await signedNotes.text(), new RegExp(`private-note-${stamp}`));
    assert.equal(note.id > 0, true);
  } finally {
    const pool = "pool" in payload.db ? payload.db.pool : undefined;
    await payload.destroy();
    if (typeof pool === "object" && pool !== null && "end" in pool && typeof pool.end === "function") {
      await pool.end();
    }
    await Promise.all(createdFiles.map((filename) => rm(join(mediaDir, filename), { force: true })));
  }
});
