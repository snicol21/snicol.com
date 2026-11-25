import assert from "node:assert/strict";
import { test } from "node:test";
import {
  homeRevalidateUrl,
  notifyHomeOnPostChange,
  notifyHomeOnPostDelete,
  sendHomeRevalidate,
} from "./revalidate-home";

const testSecret = "test-only-revalidate-secret";

function captureLogs(): { readonly logs: unknown[][]; restore: () => void } {
  const logs: unknown[][] = [];
  const previous = console.error;
  console.error = (...args: unknown[]) => {
    logs.push(args);
  };
  return {
    logs,
    restore: () => {
      console.error = previous;
    },
  };
}

test("home revalidation uses the public origin unless HOME_ORIGIN is set", () => {
  assert.equal(homeRevalidateUrl({}), "https://snicol.com/api/revalidate");
  assert.equal(homeRevalidateUrl({ HOME_ORIGIN: "http://127.0.0.1:3000" }), "http://127.0.0.1:3000/api/revalidate");
  assert.equal(homeRevalidateUrl({ HOME_ORIGIN: " https://snicol.com/ " }), "https://snicol.com/api/revalidate");
  assert.equal(homeRevalidateUrl({ HOME_ORIGIN: "https://snicol.com/api/revalidate" }), undefined);
  assert.equal(homeRevalidateUrl({ HOME_ORIGIN: "not a url" }), undefined);
});

test("the hook calls home only when the published post changes", async () => {
  const calls: string[] = [];
  const notify = async () => {
    calls.push("notify");
  };
  await notifyHomeOnPostChange({
    doc: { id: 1, _status: "draft" },
    previousDoc: { id: 1, _status: "draft" },
    findLiveStatus: async () => "published",
    notify,
  });
  await notifyHomeOnPostChange({
    doc: { id: 2, _status: "draft" },
    previousDoc: undefined,
    findLiveStatus: async () => "published",
    notify,
  });
  await notifyHomeOnPostChange({
    doc: { id: 3, _status: "draft" },
    previousDoc: { id: 3, _status: "published" },
    findLiveStatus: async () => "published",
    notify,
  });
  await notifyHomeOnPostDelete({ doc: { id: 4, _status: "draft" }, notify });
  assert.deepEqual(calls, []);

  await notifyHomeOnPostChange({
    doc: { id: 5, _status: "published" },
    previousDoc: undefined,
    findLiveStatus: async () => {
      throw new Error("unused");
    },
    notify,
  });
  await notifyHomeOnPostChange({
    doc: { id: 6, _status: "published" },
    previousDoc: { id: 6, _status: "published" },
    findLiveStatus: async () => {
      throw new Error("unused");
    },
    notify,
  });
  await notifyHomeOnPostChange({
    doc: { id: 7, _status: "draft" },
    previousDoc: { id: 7, _status: "published" },
    findLiveStatus: async () => "draft",
    notify,
  });
  await notifyHomeOnPostDelete({ doc: { id: 8, _status: "published" }, notify });
  assert.deepEqual(calls, ["notify", "notify", "notify", "notify"]);
});

test("the hook posts the secret and does not fail or log it", async () => {
  const secret = testSecret;
  const requests: { readonly url: string; readonly init: RequestInit | undefined }[] = [];
  const logs = captureLogs();
  try {
    await sendHomeRevalidate({ REVALIDATE_SECRET: secret, HOME_ORIGIN: "http://127.0.0.1:3000" }, async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      requests.push({ url, init });
      return new Response(null, { status: 500 });
    });
    await sendHomeRevalidate({ HOME_ORIGIN: "http://127.0.0.1:3000" }, async () => {
      throw new Error(secret);
    });
    await sendHomeRevalidate({ REVALIDATE_SECRET: secret, HOME_ORIGIN: "http://127.0.0.1:9" }, async () => {
      throw new Error("offline");
    });
  } finally {
    logs.restore();
  }

  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.url, "http://127.0.0.1:3000/api/revalidate");
  assert.equal(requests[0]?.init?.method, "POST");
  const headers = new Headers(requests[0]?.init?.headers);
  assert.equal(headers.get("x-revalidate-secret"), secret);
  assert.ok(requests[0]?.init?.signal instanceof AbortSignal);
  const logged = JSON.stringify(logs.logs);
  assert.equal(logged.includes(secret), false);
  assert.deepEqual(logs.logs, [
    [{ source: "revalidate-home", status: 500 }],
    [{ source: "revalidate-home", reason: "missing-secret" }],
    [{ source: "revalidate-home", reason: "Error" }],
  ]);
});
