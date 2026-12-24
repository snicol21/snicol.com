import assert from "node:assert/strict";
import { test } from "node:test";
import { notifyHomeOnPageChange, notifyHomeOnPageDelete } from "./revalidate-pages";

test("the hook calls home when a published page changes", async () => {
  const calls: string[] = [];
  const notify = async () => {
    calls.push("notify");
  };
  await notifyHomeOnPageChange({
    doc: { id: 1, _status: "draft" },
    publishedBefore: false,
    findLiveStatus: async () => "published",
    notify,
  });
  await notifyHomeOnPageChange({
    doc: { id: 2, _status: "published" },
    publishedBefore: false,
    findLiveStatus: async () => "published",
    notify,
  });
  await notifyHomeOnPageChange({
    doc: { id: 3, _status: "draft" },
    publishedBefore: true,
    findLiveStatus: async () => "draft",
    notify,
  });
  await notifyHomeOnPageDelete({
    doc: { id: 4, _status: "draft" },
    notify,
  });
  await notifyHomeOnPageDelete({
    doc: { id: 5, _status: "published" },
    notify,
  });
  assert.deepEqual(calls, ["notify", "notify", "notify"]);
});
