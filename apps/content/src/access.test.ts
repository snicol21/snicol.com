import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adminOnly,
  canAccessAdmin,
  canDeletePosts,
  canEditPosts,
  canReadVersions,
  journalAdminAccess,
  journalCreateAccess,
  mediaReadAccess,
  notesDeleteAccess,
  notesReadAccess,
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

const journalKey = { kind: "api-key", scopes: ["journal"] };
const journalKeyWithAdminRole = { kind: "api-key", scopes: ["journal"], roles: ["admin"] };
const blogNoteKey = { kind: "api-key", scopes: ["blog", "note"], roles: ["admin"] };
const bareKey = { kind: "api-key" };

test("note scope allows read and write, and a key cannot delete or borrow the admin role", () => {
  for (const user of [null, undefined, { roles: [] }, editor, viewer, journalKey, journalKeyWithAdminRole, bareKey]) {
    assert.equal(notesReadAccess(user), false);
    assert.equal(notesDeleteAccess(user), false);
  }
  assert.equal(notesReadAccess(admin), true);
  assert.equal(notesDeleteAccess(admin), true);
  assert.equal(notesReadAccess(blogNoteKey), true);
  assert.equal(notesDeleteAccess(blogNoteKey), false);
});

test("journal scope is create only, including a key that also carries the admin role", () => {
  assert.equal(journalCreateAccess(admin), true);
  assert.equal(journalAdminAccess(admin), true);
  assert.equal(journalCreateAccess(journalKey), true);
  assert.equal(journalAdminAccess(journalKey), false);
  assert.equal(journalCreateAccess(journalKeyWithAdminRole), true);
  assert.equal(journalAdminAccess(journalKeyWithAdminRole), false);
  assert.equal(journalCreateAccess(blogNoteKey), false);
  assert.equal(journalCreateAccess(bareKey), false);
  for (const user of [null, undefined, editor, viewer, { roles: [] }, blogNoteKey, bareKey]) {
    assert.equal(journalAdminAccess(user), false);
  }
});

test("blog scope allows create, update, list, and get, and a key cannot delete", () => {
  assert.equal(postsReadAccess(blogNoteKey), true);
  assert.equal(canEditPosts(blogNoteKey), true);
  assert.equal(canDeletePosts(blogNoteKey), false);
  assert.equal(canReadVersions(blogNoteKey), false);
  assert.equal(postsReadAccess(journalKey), false);
  assert.equal(canEditPosts(journalKey), false);
  assert.equal(canDeletePosts(journalKeyWithAdminRole), false);
  assert.equal(adminOnly(journalKeyWithAdminRole), false);
  assert.equal(canAccessAdmin(journalKeyWithAdminRole), false);
  assert.equal(canAccessAdmin(admin), true);
  assert.equal(canAccessAdmin(viewer), true);
  assert.equal(usersReadAccess({ ...journalKeyWithAdminRole, id: 9 }), false);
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
