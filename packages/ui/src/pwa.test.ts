import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://snicol.com/" });
Object.defineProperty(globalThis, "window", { configurable: true, writable: true, value: dom.window });
Object.defineProperty(globalThis, "document", { configurable: true, writable: true, value: dom.window.document });
Object.defineProperty(globalThis, "navigator", { configurable: true, writable: true, value: dom.window.navigator });
Object.defineProperty(globalThis, "HTMLFormElement", { configurable: true, writable: true, value: dom.window.HTMLFormElement });
Object.defineProperty(globalThis, "MessageChannel", { configurable: true, writable: true, value: MessageChannel });

const { bindSignOutCacheClear, clearSiteCaches, registerSiteServiceWorker, resetInstallOfferForTests } = await import("./pwa");

test("registration uses /sw.js at scope / and skips snicol.com subdomains", async () => {
  const calls: { url: string; scope: string | undefined }[] = [];
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      controller: null,
      register(url: string, options: { scope?: string }) {
        calls.push({ url, scope: options.scope });
        return Promise.resolve({});
      },
    },
  });
  registerSiteServiceWorker();
  await Promise.resolve();
  assert.deepEqual(calls, [{ url: "/sw.js", scope: "/" }]);

  calls.length = 0;
  dom.reconfigure({ url: "https://kindoo.snicol.com/" });
  registerSiteServiceWorker();
  await Promise.resolve();
  assert.deepEqual(calls, []);

  dom.reconfigure({ url: "https://snicol.com/" });
  registerSiteServiceWorker();
  await Promise.resolve();
  assert.deepEqual(calls, [{ url: "/sw.js", scope: "/" }]);
  resetInstallOfferForTests();
});

test("sign-out deletes every cache and tells the service worker to clear", async () => {
  const deleted: string[] = [];
  const messages: unknown[] = [];
  Object.defineProperty(window, "caches", {
    configurable: true,
    value: {
      async keys() {
        return ["snicol-static-v1", "other"];
      },
      async delete(name: string) {
        deleted.push(name);
        return true;
      },
    },
  });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      controller: {
        postMessage(message: unknown, transfer?: Transferable[]) {
          messages.push(message);
          const port = transfer?.[0];
          if (port instanceof MessagePort) {
            port.postMessage({ cleared: true });
            port.close();
          }
        },
      },
      register() {
        return Promise.resolve({});
      },
    },
  });
  await clearSiteCaches();
  assert.deepEqual(deleted.sort(), ["other", "snicol-static-v1"]);
  assert.deepEqual(messages, [{ type: "snicol-clear-caches" }]);
});

test("a sign-out form clears caches before it submits, and other forms do not", async () => {
  const deleted: string[] = [];
  Object.defineProperty(window, "caches", {
    configurable: true,
    value: {
      async keys() {
        return ["snicol-static-v1"];
      },
      async delete(name: string) {
        deleted.push(name);
        return true;
      },
    },
  });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { controller: null },
  });
  const unbind = bindSignOutCacheClear(document);
  const logout = document.createElement("form");
  logout.method = "post";
  logout.action = "/logout";
  let submitted = 0;
  logout.requestSubmit = () => {
    submitted += 1;
  };
  document.body.append(logout);
  logout.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(submitted, 1);
  assert.deepEqual(deleted, ["snicol-static-v1"]);

  const other = document.createElement("form");
  other.method = "post";
  other.action = "/login";
  let otherSubmitted = 0;
  other.addEventListener("submit", (event) => {
    event.preventDefault();
    otherSubmitted += 1;
  });
  document.body.append(other);
  other.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  assert.equal(otherSubmitted, 1);
  assert.deepEqual(deleted, ["snicol-static-v1"]);
  unbind();
});

test("every app layout publishes the same theme-color viewport", () => {
  const viewport = readFileSync(new URL("./site-viewport.ts", import.meta.url), "utf8");
  assert.match(viewport, /light: "#fbfaf7"/);
  assert.match(viewport, /dark: "#12151c"/);
  const root = new URL("../../../", import.meta.url);
  for (const file of [
    "apps/home/src/app/layout.tsx",
    "apps/portfolio/src/app/layout.tsx",
    "apps/design/src/app/layout.tsx",
    "apps/content/src/app/(site)/layout.tsx",
    "apps/content/src/app/(payload)/layout.tsx",
  ]) {
    const source = readFileSync(new URL(file, root), "utf8");
    assert.match(source, /siteViewport/, file);
    assert.match(source, /export const viewport/, file);
  }
});
