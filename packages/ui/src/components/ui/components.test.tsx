import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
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

const { render, screen, cleanup } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");
const { Button } = await import("./button");
const { Card, CardLink } = await import("./card");
const { ToggleGroup, ToggleGroupItem } = await import("./toggle-group");
const { Tabs, TabsList, TabsTrigger, TabsContent } = await import("./tabs");

after(() => {
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

before(() => cleanup());

test("Button renders each variant with its data-variant marker and an accessible name", () => {
  for (const variant of ["default", "secondary", "outline", "ghost", "link", "destructive"] as const) {
    const { unmount } = render(<Button variant={variant}>Send</Button>);
    const button = screen.getByRole("button", { name: "Send" });
    assert.equal(button.getAttribute("data-variant"), variant);
    unmount();
  }
});

test("Button carries lift and press, and the link variant stays a text link", () => {
  const { unmount } = render(<Button>Send</Button>);
  const button = screen.getByRole("button", { name: "Send" });
  assert.ok(button.classList.contains("snicol-lift"));
  assert.ok(button.classList.contains("snicol-press"));
  assert.equal(button.classList.contains("snicol-link"), false);
  unmount();

  render(<Button variant="link">Docs</Button>);
  const link = screen.getByRole("button", { name: "Docs" });
  assert.ok(link.classList.contains("snicol-link"));
  assert.equal(link.classList.contains("snicol-lift"), false);
  assert.equal(link.classList.contains("snicol-press"), false);
});

test("Card is static and leaves lift and press to CardLink", () => {
  render(<Card>Note</Card>);
  const card = screen.getByText("Note");
  assert.equal(card.tagName, "DIV");
  assert.equal(card.getAttribute("data-slot"), "card");
  assert.equal(card.classList.contains("snicol-lift"), false);
  assert.equal(card.classList.contains("snicol-press"), false);
  assert.ok(card.classList.contains("snicol-card"));
  assert.ok(card.classList.contains("border-border"));
});

test("CardLink is the anchor and adds press to the shared card classes", () => {
  render(<CardLink href="/portfolio">Portfolio</CardLink>);
  const link = screen.getByRole("link", { name: "Portfolio" });
  assert.equal(link.tagName, "A");
  assert.equal(link.getAttribute("href"), "/portfolio");
  assert.equal(link.getAttribute("data-slot"), "card");
  assert.ok(link.classList.contains("snicol-lift"));
  assert.ok(link.classList.contains("snicol-press"));
  assert.ok(link.classList.contains("snicol-card"));
  assert.ok(link.classList.contains("no-underline"));
});

test("Button disabled state blocks activation and exposes the disabled attribute", async () => {
  let clicks = 0;
  render(
    <Button disabled onClick={() => clicks++}>
      Save
    </Button>,
  );
  const button = screen.getByRole("button", { name: "Save" });
  assert.equal(button.hasAttribute("disabled"), true);
  await userEvent.click(button);
  assert.equal(clicks, 0, "a disabled button must not fire onClick");
});

test("ToggleGroup keyboard activation roves focus with arrow keys and selects with Space", async () => {
  const user = userEvent.setup();
  render(
    <ToggleGroup type="single" defaultValue="grid" aria-label="Layout">
      <ToggleGroupItem value="grid" aria-label="Grid">
        Grid
      </ToggleGroupItem>
      <ToggleGroupItem value="list" aria-label="List">
        List
      </ToggleGroupItem>
    </ToggleGroup>,
  );
  const grid = screen.getByRole("radio", { name: "Grid" });
  const list = screen.getByRole("radio", { name: "List" });
  assert.equal(grid.getAttribute("aria-checked"), "true");

  grid.focus();
  await user.keyboard("[ArrowRight]");
  assert.equal(document.activeElement, list, "arrow-key navigation must rove focus to the next item");
  assert.equal(list.getAttribute("aria-checked"), "false", "roving focus alone must not select an item");

  await user.keyboard("[Space]");
  assert.equal(list.getAttribute("aria-checked"), "true", "Space must select the focused item");
  assert.equal(grid.getAttribute("aria-checked"), "false");
});

test("Tabs keyboard activation selects a panel with the correct accessible relation", async () => {
  const user = userEvent.setup();
  render(
    <Tabs defaultValue="tokens">
      <TabsList aria-label="Catalog sections">
        <TabsTrigger value="tokens">Tokens</TabsTrigger>
        <TabsTrigger value="type">Type</TabsTrigger>
      </TabsList>
      <TabsContent value="tokens">Token palette</TabsContent>
      <TabsContent value="type">Type scale</TabsContent>
    </Tabs>,
  );
  const tokensTab = screen.getByRole("tab", { name: "Tokens" });
  const typeTab = screen.getByRole("tab", { name: "Type" });
  tokensTab.focus();
  await user.keyboard("[ArrowRight]");
  assert.equal(typeTab.getAttribute("aria-selected"), "true");
  const panel = screen.getByRole("tabpanel", { name: "Type" });
  assert.equal(typeTab.getAttribute("aria-controls"), panel.id);
  assert.equal(panel.getAttribute("aria-labelledby"), typeTab.id);
});
