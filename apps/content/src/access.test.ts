import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adminOnly,
  canDeletePosts,
  canEditPosts,
  canReadVersions,
  journalAdminAccess,
  journalCreateAccess,
  mediaReadAccess,
  notesAccess,
  postsReadAccess,
  usersReadAccess,
} from "./access";

const admin = { id: "1", roles: ["admin"] };
const editor = { id: "2", roles: ["editor"] };
const viewer = { id: "3", roles: ["viewer"] };

test("anonymous visitors cannot list media, and a static read without published ids fails closed", async () => {
  assert.equal(await mediaReadAccess({ req: { user: null } }), false);
  assert.equal(await mediaReadAccess({ req: { user: null }, isReadingStaticFile: true }), false);
  assert.equal(await mediaReadAccess({ req: { user: admin }, isReadingStaticFile: true }), true);
  assert.equal(await mediaReadAccess({ req: { user: { kind: "api-key" } }, isReadingStaticFile: true }), false);
  assert.equal(
    await mediaReadAccess({
      isReadingStaticFile: true,
      req: { user: { kind: "api-key", roles: ["admin"] } },
    }),
    false,
  );
});

const apiKey = { kind: "api-key" };
const keyWithAdminRole = { kind: "api-key", roles: ["admin"] };

test("notes are admin only, including a key that also carries the admin role", () => {
  for (const user of [null, undefined, { roles: [] }, editor, viewer, apiKey, keyWithAdminRole]) {
    assert.equal(notesAccess(user), false);
  }
  assert.equal(notesAccess(admin), true);
});

test("a journal key can create and cannot read, update, or delete", () => {
  assert.equal(journalCreateAccess(admin), true);
  assert.equal(journalAdminAccess(admin), true);
  assert.equal(journalCreateAccess(apiKey), true);
  assert.equal(journalAdminAccess(apiKey), false);
  assert.equal(journalCreateAccess(keyWithAdminRole), true);
  assert.equal(journalAdminAccess(keyWithAdminRole), false);
  for (const user of [null, undefined, editor, viewer, { roles: [] }]) {
    assert.equal(journalCreateAccess(user), false);
    assert.equal(journalAdminAccess(user), false);
  }
});

test("anonymous post reads are published only", () => {
  assert.deepEqual(postsReadAccess(null), { _status: { equals: "published" } });
  assert.deepEqual(postsReadAccess(undefined), { _status: { equals: "published" } });
  assert.deepEqual(postsReadAccess({ roles: [] }), { _status: { equals: "published" } });
  assert.equal(canEditPosts(null), false);
  assert.equal(canDeletePosts(null), false);
  assert.equal(canReadVersions(null), false);
  assert.equal(usersReadAccess(null), false);
});

test("roles grant post access and keep viewers from writing", () => {
  assert.equal(postsReadAccess(admin), true);
  assert.equal(postsReadAccess(editor), true);
  assert.equal(postsReadAccess(viewer), true);
  assert.equal(canEditPosts(editor), true);
  assert.equal(canEditPosts(viewer), false);
  assert.equal(canDeletePosts(admin), true);
  assert.equal(canDeletePosts(editor), false);
  assert.equal(canReadVersions(viewer), true);
  assert.equal(adminOnly(editor), false);
  assert.deepEqual(usersReadAccess(viewer), { id: { equals: "3" } });
  assert.equal(usersReadAccess(admin), true);
});
