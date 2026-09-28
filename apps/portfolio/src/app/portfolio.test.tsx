import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { portfolioProjects } from "../content/projects";
import { ProjectDisclosure } from "../components/project-disclosure";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
});
const globals: Record<string, unknown> = {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  DocumentFragment: dom.window.DocumentFragment,
  Node: dom.window.Node,
  Event: dom.window.Event,
  getComputedStyle: dom.window.getComputedStyle,
  requestAnimationFrame: (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0),
  cancelAnimationFrame: (handle: number) => clearTimeout(handle),
};
const restore = new Map<string, unknown>();

for (const [key, value] of Object.entries(globals)) {
  restore.set(key, (globalThis as Record<string, unknown>)[key]);
  (globalThis as Record<string, unknown>)[key] = value;
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const React = await import("react");

beforeEach(() => cleanup());

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
  dom.window.close();
});

test("portfolio projects have unique identities, complete content, and canonical routes", () => {
  assert.ok(portfolioProjects.length > 0);
  assert.equal(
    new Set(portfolioProjects.map(({ title }) => title)).size,
    portfolioProjects.length,
  );
  assert.equal(
    new Set(portfolioProjects.map(({ href }) => href)).size,
    portfolioProjects.length,
  );
  assert.equal(
    new Set(portfolioProjects.map(({ publicPath }) => publicPath)).size,
    portfolioProjects.length,
  );

  for (const project of portfolioProjects) {
    assert.ok(project.summary.trim().length > 0);
    assert.ok(project.tags.length > 0);
    assert.ok(project.detail.trim().length > 0);
    assert.match(project.publicPath, /^\/portfolio\/projects\/[a-z0-9-]+$/);
  }

  assert.deepEqual(
    portfolioProjects.find(({ title }) => title === "Field Notes"),
    {
      title: "Field Notes",
      summary: "A calmer way to collect observations, references, and next steps.",
      tags: ["Product", "Interface"],
      href: "/projects/example",
      publicPath: "/portfolio/projects/example",
      detail: "This small concept gives loose thoughts enough structure to become useful.",
    },
  );
});

test("the project log exposes a collapsed native disclosure with an accessible name and tags", () => {
  render(
    <ProjectDisclosure
      project={portfolioProjects[0]}
      action={<a href={portfolioProjects[0].href}>Open the case study</a>}
    />,
  );
  assert.equal(
    screen.getByRole("heading", { name: "Field Notes", level: 3 }).textContent,
    "Field Notes",
  );
  assert.equal(
    screen.getByText("A calmer way to collect observations, references, and next steps.")
      .textContent,
    "A calmer way to collect observations, references, and next steps.",
  );

  const disclosure = document.querySelector("summary");
  assert.ok(disclosure);
  assert.equal(disclosure.tagName, "SUMMARY");
  assert.equal(disclosure.closest("details")?.hasAttribute("open"), false);
  assert.match(
    disclosure.textContent?.replace(/\s+/g, " ").trim() ?? "",
    /Field Notes.*A calmer way.*Product.*Interface/,
  );
  const tags = screen.getByRole("list", { name: "Field Notes tags" });
  assert.deepEqual(
    Array.from(tags.querySelectorAll('[role="listitem"]'), (tag) => tag.textContent),
    ["Product", "Interface"],
  );
});

test("opening the project disclosure reveals its detail and case-study destination", async () => {
  const user = userEvent.setup();
  render(
    <ProjectDisclosure
      project={portfolioProjects[0]}
      action={<a href={portfolioProjects[0].href}>Open the case study</a>}
    />,
  );

  const disclosure = document.querySelector("summary");
  assert.ok(disclosure);
  await user.click(disclosure);
  assert.equal(disclosure.closest("details")?.hasAttribute("open"), true);

  assert.equal(
    screen.getByText(
      "This small concept gives loose thoughts enough structure to become useful.",
    ).textContent,
    "This small concept gives loose thoughts enough structure to become useful.",
  );
  assert.equal(screen.getByText("Project details open").textContent, "Project details open");
  assert.equal(
    screen.getByRole("link", { name: "Open the case study" }).getAttribute("href"),
    "/projects/example",
  );
});
