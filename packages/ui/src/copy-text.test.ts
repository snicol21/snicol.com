import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";
import { copyText } from "./copy-text";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
const restore = new Map<string, unknown>();
for (const [key, value] of Object.entries({
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Node: dom.window.Node,
})) {
  restore.set(key, (globalThis as Record<string, unknown>)[key]);
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

after(() => {
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

function setClipboard(value: { writeText?: (text: string) => Promise<void> } | undefined) {
  Object.defineProperty(dom.window.navigator, "clipboard", { configurable: true, value });
}

test("copyText uses clipboard.writeText when it succeeds", async () => {
  const written: string[] = [];
  setClipboard({
    writeText: async (text) => {
      written.push(text);
    },
  });
  assert.equal(await copyText("sk_live_xxx"), true);
  assert.deepEqual(written, ["sk_live_xxx"]);
  assert.equal(dom.window.document.querySelector("textarea"), null);
});

test("copyText falls back when writeText fails and reports a failed selection", async () => {
  setClipboard({
    writeText: async () => {
      throw new Error("denied");
    },
  });
  dom.window.document.execCommand = () => false;
  assert.equal(await copyText("sk_live_xxx"), false);
  assert.equal(dom.window.document.querySelector("textarea"), null);
});

test("copyText falls back when clipboard is missing", async () => {
  const selected: string[] = [];
  setClipboard(undefined);
  dom.window.document.execCommand = () => {
    const area = dom.window.document.querySelector("textarea");
    selected.push(area?.value ?? "");
    return true;
  };
  assert.equal(await copyText("export SNICOL_CONTENT_TOKEN=sk_live_xxx"), true);
  assert.deepEqual(selected, ["export SNICOL_CONTENT_TOKEN=sk_live_xxx"]);
  assert.equal(dom.window.document.querySelector("textarea"), null);
});

test("copyText gives writeText one second, then uses the selection", async () => {
  setClipboard({
    writeText: () => new Promise(() => undefined),
  });
  let selected = "";
  dom.window.document.execCommand = () => {
    selected = dom.window.document.querySelector("textarea")?.value ?? "";
    return true;
  };
  const started = Date.now();
  assert.equal(await copyText("sk_live_xxx"), true);
  assert.ok(Date.now() - started >= 900);
  assert.equal(selected, "sk_live_xxx");
});
