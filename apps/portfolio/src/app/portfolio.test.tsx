import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { SiteShell } from "@snicol/ui/components/site-shell";
import { portfolioProjects } from "../content/projects";
import { ProjectDisclosure } from "../components/project-disclosure";
import ExampleProject from "./projects/example/page";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
});
const React = await import("react");
const globals: Record<string, unknown> = {
  React,
  window: dom.window,
  self: dom.window,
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

function renderPortfolioRoute(page: React.ReactNode) {
  return render(<SiteShell activeSection="work">{page}</SiteShell>);
}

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

test("the root layout wraps portfolio routes in the shared Work shell", () => {
  const rootLayout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
  assert.match(rootLayout, /import \{ SiteShell \} from "@snicol\/ui\/components\/site-shell"/);
  assert.match(rootLayout, /<SiteShell activeSection="work">\s*\{children\}\s*<\/SiteShell>/);

  renderPortfolioRoute(
    <main className="portfolio-shell">
      <ProjectDisclosure
        project={portfolioProjects[0]}
        action={<a href="/projects/example">Open the case study</a>}
      />
    </main>,
  );
  const primaryNavigation = screen.getByRole("navigation", { name: "Primary" });
  const currentRoute = screen.getByRole("link", { name: "Work" });
  assert.equal(currentRoute.getAttribute("href"), "/portfolio");
  assert.equal(currentRoute.getAttribute("aria-current"), "page");
  assert.equal(primaryNavigation.querySelectorAll('[aria-current="page"]').length, 1);
  assert.equal(screen.getAllByRole("navigation").length, 1);
  assert.equal(screen.getAllByRole("link", { name: "Home" }).length, 1);
  assert.equal(screen.queryByRole("link", { name: "Snicol / Work" }), null);
  cleanup();

  renderPortfolioRoute(<ExampleProject />);
  assert.equal(screen.getAllByRole("navigation").length, 1);
  assert.equal(screen.getAllByRole("link", { name: "Home" }).length, 1);
  assert.equal(screen.queryByRole("link", { name: "Snicol / Work" }), null);
  cleanup();
});

test("the Field Log route keeps its native disclosure and accessible project content", async () => {
  const user = userEvent.setup();
  renderPortfolioRoute(
    <main className="portfolio-shell">
      <ProjectDisclosure
        project={portfolioProjects[0]}
        action={<a href="/projects/example">Open the case study</a>}
      />
    </main>,
  );

  const disclosure = document.querySelector("summary");
  assert.ok(disclosure);
  assert.equal(disclosure.tagName, "SUMMARY");
  assert.equal(disclosure.closest("details")?.hasAttribute("open"), false);
  assert.equal(
    screen.getByRole("heading", { name: "Field Notes", level: 3 }).textContent,
    "Field Notes",
  );
  assert.equal(
    screen.getByText("A calmer way to collect observations, references, and next steps.")
      .textContent,
    "A calmer way to collect observations, references, and next steps.",
  );
  assert.deepEqual(
    Array.from(
      screen.getByRole("list", { name: "Field Notes tags" }).querySelectorAll('[role="listitem"]'),
      (tag) => tag.textContent,
    ),
    ["Product", "Interface"],
  );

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

test("the case study keeps All projects inside its article and links to the portfolio root", () => {
  renderPortfolioRoute(<ExampleProject />);

  const article = screen.getByRole("article");
  const allProjects = screen.getByRole("link", { name: "All projects" });
  assert.equal(article.contains(allProjects), true);
  assert.equal(allProjects.getAttribute("href"), "/");
});
