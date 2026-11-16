import assert from "node:assert/strict";
import { after, afterEach, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/login" });
const globals: Record<string, unknown> = {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  DocumentFragment: dom.window.DocumentFragment,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle,
  requestAnimationFrame: (callback: FrameRequestCallback) => setTimeout(() => callback(Date.now()), 0),
  cancelAnimationFrame: (handle: number) => clearTimeout(handle),
};
const restore = new Map<string, unknown>();
for (const [key, value] of Object.entries(globals)) {
  restore.set(key, (globalThis as Record<string, unknown>)[key]);
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { LoginPanel } = await import("./login-panel");

afterEach(() => {
  cleanup();
});

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

const signIn = async () => {};

test("the ready sign-in form names the password field and hides sign-out", () => {
  render(<LoginPanel status="ready" nextPath="/admin" signedIn={false} signIn={signIn} />);
  assert.equal(screen.getByRole("heading", { name: "Sign in", level: 1 }).textContent, "Sign in");
  assert.equal(screen.getByLabelText("Password").getAttribute("type"), "password");
  assert.equal(screen.getByRole("button", { name: "Sign in" }).getAttribute("type"), "submit");
  assert.equal(screen.queryByRole("button", { name: "Sign out" }), null);
  assert.equal(screen.queryByRole("alert"), null);
  assert.equal(screen.queryByRole("link", { name: "Sign in" }), null);
});

test("a valid session shows a sign-out form", () => {
  render(<LoginPanel status="ready" nextPath="/admin" signedIn signIn={signIn} />);
  const signOut = screen.getByRole("button", { name: "Sign out" }).closest("form");
  assert.equal(signOut?.getAttribute("action"), "/logout");
  assert.equal(signOut?.getAttribute("method"), "post");
});

test("a rejected password shows an alert and an unconfigured sign-in has no password field", () => {
  const { unmount } = render(
    <LoginPanel status="invalid" nextPath="/admin" signedIn={false} signIn={signIn} />,
  );
  assert.equal(screen.getByRole("alert").textContent, "That password is not right.");
  assert.equal(screen.getByLabelText("Password").getAttribute("aria-invalid"), "true");
  assert.equal(screen.queryByRole("button", { name: "Sign out" }), null);
  unmount();

  render(<LoginPanel status="unconfigured" signedIn={false} signIn={signIn} />);
  assert.equal(screen.getByText("Sign-in is not configured.").textContent, "Sign-in is not configured.");
  assert.equal(screen.queryByLabelText("Password"), null);
  assert.equal(screen.queryByRole("button", { name: "Sign in" }), null);
  assert.equal(screen.queryByRole("button", { name: "Sign out" }), null);
});
