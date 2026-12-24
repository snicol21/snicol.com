import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adminOnly,
  canAccessAdmin,
  canDeletePosts,
  canEditPosts,
  canReadVersions,
  canUpdatePosts,
  journalAdminAccess,
  journalCreateAccess,
  journalReadAccess,
  journalUpdateAccess,
  mediaReadAccess,
  notesCreateAccess,
  notesDeleteAccess,
  notesReadAccess,
  notesUpdateAccess,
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

const off = { read: false, update: false };
const granted = {
  blog: { read: true, update: true },
  note: { read: true, update: true },
  journal: off,
};
const journalKey = { kind: "api-key", scopes: ["journal"], permissions: { blog: off, note: off, journal: off } };
const journalKeyWithAdminRole = { kind: "api-key", scopes: ["journal"], permissions: { blog: off, note: off, journal: off }, roles: ["admin"] };
const blogNoteKey = { kind: "api-key", scopes: ["blog", "note"], permissions: granted, roles: ["admin"] };
const bareKey = { kind: "api-key" };

test("note scope allows create, and read and update follow the key", () => {
  for (const user of [null, undefined, { roles: [] }, editor, viewer, journalKey, journalKeyWithAdminRole, bareKey]) {
    assert.equal(notesReadAccess(user), false);
    assert.equal(notesCreateAccess(user), false);
    assert.equal(notesUpdateAccess(user), false);
    assert.equal(notesDeleteAccess(user), false);
  }
  assert.equal(notesReadAccess(admin), true);
  assert.equal(notesCreateAccess(admin), true);
  assert.equal(notesUpdateAccess(admin), true);
  assert.equal(notesDeleteAccess(admin), true);
  assert.equal(notesCreateAccess(blogNoteKey), true);
  assert.equal(notesReadAccess(blogNoteKey), true);
  assert.equal(notesUpdateAccess(blogNoteKey), true);
  assert.equal(notesDeleteAccess(blogNoteKey), false);
  const readOnly = { kind: "api-key", scopes: ["note"], permissions: { blog: off, note: { read: true, update: false }, journal: off } };
  assert.equal(notesCreateAccess(readOnly), true);
  assert.equal(notesReadAccess(readOnly), true);
  assert.equal(notesUpdateAccess(readOnly), false);
});

test("journal create stays on the scope, and read and update follow the key", () => {
  assert.equal(journalCreateAccess(admin), true);
  assert.equal(journalAdminAccess(admin), true);
  assert.equal(journalReadAccess(admin), true);
  assert.equal(journalUpdateAccess(admin), true);
  assert.equal(journalCreateAccess(journalKey), true);
  assert.equal(journalAdminAccess(journalKey), false);
  assert.equal(journalReadAccess(journalKey), false);
  assert.equal(journalUpdateAccess(journalKey), false);
  assert.equal(journalCreateAccess(journalKeyWithAdminRole), true);
  assert.equal(journalAdminAccess(journalKeyWithAdminRole), false);
  assert.equal(journalReadAccess(journalKeyWithAdminRole), false);
  assert.equal(journalCreateAccess(blogNoteKey), false);
  assert.equal(journalCreateAccess(bareKey), false);
  const journalReader = {
    kind: "api-key",
    scopes: ["journal"],
    permissions: { blog: off, note: off, journal: { read: true, update: false } },
  };
  assert.equal(journalReadAccess(journalReader), true);
  assert.equal(journalUpdateAccess(journalReader), false);
  assert.equal(journalCreateAccess(journalReader), true);
  for (const user of [null, undefined, editor, viewer, { roles: [] }, blogNoteKey, bareKey]) {
    assert.equal(journalAdminAccess(user), false);
    assert.equal(journalReadAccess(user), false);
  }
});

test("blog create stays on the scope, and read and update follow the key", () => {
  assert.equal(postsReadAccess(blogNoteKey), true);
  assert.equal(canEditPosts(blogNoteKey), true);
  assert.equal(canUpdatePosts(blogNoteKey), true);
  assert.equal(canDeletePosts(blogNoteKey), false);
  assert.equal(canReadVersions(blogNoteKey), false);
  assert.equal(postsReadAccess(journalKey), false);
  assert.equal(canEditPosts(journalKey), false);
  assert.equal(canUpdatePosts(journalKey), false);
  const blogCreateOnly = { kind: "api-key", scopes: ["blog"], permissions: { blog: off, note: off, journal: off } };
  assert.equal(canEditPosts(blogCreateOnly), true);
  assert.equal(postsReadAccess(blogCreateOnly), false);
  assert.equal(canUpdatePosts(blogCreateOnly), false);
  const blogReadOnly = { kind: "api-key", scopes: [], permissions: { blog: { read: true, update: false }, note: off, journal: off } };
  assert.equal(canEditPosts(blogReadOnly), false);
  assert.equal(postsReadAccess(blogReadOnly), false);
  assert.equal(canUpdatePosts(blogReadOnly), false);
  const noteTogglesWithoutScope = {
    kind: "api-key",
    scopes: ["blog"],
    permissions: { blog: off, note: { read: true, update: true }, journal: off },
  };
  assert.equal(notesReadAccess(noteTogglesWithoutScope), false);
  assert.equal(notesUpdateAccess(noteTogglesWithoutScope), false);
  assert.equal(notesCreateAccess(noteTogglesWithoutScope), false);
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

test("member grants open notes and journal without opening admin", () => {
  const notesMember = { id: "4", roles: ["viewer"], authRole: "member", grants: ["notes"] };
  const journalMember = { id: "5", roles: ["viewer"], authRole: "member", grants: ["journal"] };
  const cmsMember = { id: "6", roles: ["editor"], authRole: "member", grants: ["cms"] };
  assert.equal(notesReadAccess(notesMember), true);
  assert.equal(notesReadAccess(journalMember), false);
  assert.equal(journalReadAccess(journalMember), true);
  assert.equal(journalReadAccess(notesMember), false);
  assert.equal(canAccessAdmin(cmsMember), true);
  assert.equal(canAccessAdmin(notesMember), false);
  assert.equal(notesDeleteAccess(notesMember), false);
});

test("roles grant post access and keep viewers from writing", () => {
  assert.equal(postsReadAccess(admin), true);
  assert.equal(postsReadAccess(editor), true);
  assert.equal(postsReadAccess(viewer), true);
  assert.equal(canEditPosts(editor), true);
  assert.equal(canUpdatePosts(editor), true);
  assert.equal(canEditPosts(viewer), false);
  assert.equal(canUpdatePosts(viewer), false);
  assert.equal(canDeletePosts(admin), true);
  assert.equal(canDeletePosts(editor), false);
  assert.equal(canReadVersions(viewer), true);
  assert.equal(adminOnly(editor), false);
  assert.deepEqual(usersReadAccess(viewer), { id: { equals: "3" } });
  assert.equal(usersReadAccess(admin), true);
});
