import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adminOnly,
  canDeletePosts,
  canEditPosts,
  canReadVersions,
  mediaReadAccess,
  postsReadAccess,
  usersReadAccess,
} from "./access";

const admin = { id: "1", roles: ["admin"] };
const editor = { id: "2", roles: ["editor"] };
const viewer = { id: "3", roles: ["viewer"] };

test("anonymous visitors can read a media file and not the media collection", () => {
  assert.deepEqual(mediaReadAccess({ req: { user: null }, isReadingStaticFile: true }), {
    id: { exists: true },
  });
  assert.equal(mediaReadAccess({ req: { user: null } }), false);
  assert.equal(mediaReadAccess({ req: { user: admin }, isReadingStaticFile: true }), true);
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
