import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://snicol.com/" });
for (const [key, value] of Object.entries({
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Node: dom.window.Node,
  Event: dom.window.Event,
})) {
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
window.matchMedia = (query: string) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() {
    return false;
  },
  onchange: null,
  addListener() {},
  removeListener() {},
});

const { render, screen, cleanup, act } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");
const { InstallControl } = await import("./install-control");
const { resetInstallOfferForTests } = await import("../pwa");

beforeEach(() => {
  cleanup();
  resetInstallOfferForTests();
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
    onchange: null,
    addListener() {},
    removeListener() {},
  });
});

function promptEvent() {
  let prompted = 0;
  const userChoice = Promise.resolve({ outcome: "accepted" as const });
  const event = new window.Event("beforeinstallprompt", { cancelable: true });
  Object.assign(event, {
    prompt: () => {
      prompted += 1;
      return Promise.resolve();
    },
    userChoice,
  });
  return { event, userChoice, prompted: () => prompted };
}

test("the install control stays hidden until the browser offers a prompt", () => {
  render(React.createElement(InstallControl));
  assert.equal(screen.queryByRole("button", { name: "Install app" }), null);
  assert.equal(screen.queryByText(/Add to Home Screen/), null);
});

test("Install app uses the browser prompt and then hides", async () => {
  const user = userEvent.setup();
  const { event, prompted, userChoice } = promptEvent();
  window.dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
  render(React.createElement(InstallControl));
  await user.click(screen.getByRole("button", { name: "Install app" }));
  assert.equal(prompted(), 1);
  await act(async () => {
    await userChoice;
  });
  assert.equal(screen.queryByRole("button", { name: "Install app" }), null);
});

test("iOS shows an Add to Home Screen hint until the app is standalone", () => {
  Object.defineProperty(navigator, "userAgent", {
    configurable: true,
    value: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15",
  });
  render(React.createElement(InstallControl));
  const hint = screen.getByText(/Add to Home Screen/);
  assert.match(hint.textContent ?? "", /Share/);
  assert.equal(hint.tagName, "P");
  cleanup();
  window.matchMedia = (query: string) => ({
    matches: query === "(display-mode: standalone)",
    media: query,
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
    onchange: null,
    addListener() {},
    removeListener() {},
  });
  resetInstallOfferForTests();
  render(React.createElement(InstallControl));
  assert.equal(screen.queryByText(/Add to Home Screen/), null);
});
