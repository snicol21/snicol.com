import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { SiteShell } from "@snicol/ui/components/site-shell";
import { workProject, workProjects } from "../content/projects";
import WorkDetail from "./[slug]/page";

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
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { default: Portfolio } = await import("./page");

const previousFetch = globalThis.fetch;
globalThis.fetch = async () => {
  throw new Error("cms-offline");
};

beforeEach(() => cleanup());

after(() => {
  cleanup();
  globalThis.fetch = previousFetch;
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("portfolio asks Home for the session and does not verify the cookie itself", () => {
  const shell = readFileSync(new URL("./portfolio-shell.tsx", import.meta.url), "utf8");
  assert.match(shell, /session=\{\{ kind: "discover" \}\}/);
  assert.doesNotMatch(shell, /@snicol\/auth|SNICOL_AUTH_/);
});

test("work projects keep the eight slugs, titles, and non-wrapping neighbors", () => {
  assert.deepEqual(
    workProjects.map((project) => project.slug),
    ["automated-insights", "design-system", "admin-console", "clabsi", "hcposh", "snicol-com", "nicol-family-story", "leisel-rose"],
  );
  assert.equal(workProject("missing"), null);
  assert.equal(workProject("automated-insights")?.previous, undefined);
  assert.equal(workProject("snicol-com")?.previous?.slug, "hcposh");
  assert.equal(workProject("snicol-com")?.next?.slug, "nicol-family-story");
  assert.equal(workProject("nicol-family-story")?.next?.slug, "leisel-rose");
  assert.equal(workProject("nicol-family-story")?.previous?.slug, "snicol-com");
  assert.equal(workProject("nicol-family-story")?.project.link?.href, "https://family.snicol.com");
  assert.equal(workProject("leisel-rose")?.next, undefined);
  assert.equal(workProject("leisel-rose")?.previous?.slug, "nicol-family-story");
  assert.equal(workProject("leisel-rose")?.project.link?.href, "https://leiselrose.com");
  assert.equal(workProject("automated-insights")?.next?.title, "Mayo Clinic Platform design system");
  const clabsi = workProject("clabsi")?.project;
  assert.ok(clabsi?.readMore);
  assert.deepEqual(
    clabsi.readMore.map((paper) => paper.href),
    [
      "https://www.ncbi.nlm.nih.gov/pubmed/29661634",
      "https://www.ajicjournal.org/article/S0196-6553(13)00406-9/abstract",
    ],
  );
});

test("the portfolio lists the eight cards and drops the seed mark", async () => {
  render(
    <SiteShell activeSection="work">
      {await Portfolio()}
    </SiteShell>,
  );
  assert.deepEqual(
    screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ["Projects", ...workProjects.map((project) => project.title)],
  );
  assert.equal(
    screen.getByRole("link", { name: /Automated Insights/ }).getAttribute("href"),
    "/automated-insights",
  );
  assert.equal(screen.getByText("Eight pieces").textContent, "Eight pieces");
  assert.equal(
    screen.getByRole("link", { name: /The Nicol Family Story/ }).getAttribute("href"),
    "/nicol-family-story",
  );
  assert.equal(document.querySelector('a.work-card[href="/leisel-rose"]')?.getAttribute("href"), "/leisel-rose");
  assert.equal(document.querySelector("img[src*='seed-mark']"), null);
  const suit = screen.getByRole("img", {
    name: "Illustration of Spencer winking in a suit, jacket over his shoulder",
  });
  assert.equal(suit.getAttribute("alt"), "Illustration of Spencer winking in a suit, jacket over his shoulder");
  assert.match(decodeURIComponent(suit.getAttribute("src") ?? ""), /\/portfolio\/spencer_suit_cartoon\.jpg/);
  assert.equal(suit.closest("a"), null);
  assert.equal(suit.getAttribute("loading"), "lazy");
  const primary = screen.getByRole("navigation", { name: "Primary" });
  assert.equal(primary.querySelector('a[aria-current="page"]')?.textContent, "Portfolio");
});

test("the portfolio pages keep the shared header and CMS fallback loader", () => {
  const index = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
  const detail = readFileSync(new URL("./[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(index, /<SitePageHeader[\s>]/);
  assert.match(detail, /<SitePageHeader[\s>]/);
  assert.match(index, /publishedPortfolioProjects/);
  assert.match(detail, /publishedPortfolioProjects/);
  assert.match(index, /export const revalidate = 600/);
  assert.doesNotMatch(detail, /dynamicParams\s*=\s*false/);
  assert.match(detail, /notFound\(\)/);
});

test("a work detail shows its copy, chips or papers, and project traversal", async () => {
  render(await WorkDetail({ params: Promise.resolve({ slug: "design-system" }) }));
  assert.equal(
    screen.getByRole("heading", { level: 1 }).textContent,
    "Mayo Clinic Platform design system",
  );
  assert.equal(screen.getByText("React").textContent, "React");
  const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
  assert.deepEqual(
    [...trail.querySelectorAll(".snicol-page-header__crumbs a")].map((link) => link.getAttribute("href")),
    ["/", "/portfolio"],
  );
  assert.equal(trail.querySelector(".snicol-page-header__mobile-back")?.getAttribute("href"), "/portfolio");
  assert.equal(trail.querySelector("[aria-current='page']")?.textContent, "Mayo Clinic Platform design system");
  assert.equal(screen.queryByRole("link", { name: "Back to all work" }), null);
  const traversal = screen.getByRole("navigation", { name: "Project navigation" });
  assert.equal(traversal.querySelector(".page-traversal__previous")?.getAttribute("href"), "/portfolio/automated-insights");
  assert.equal(screen.getByRole("link", { name: "All projects" }).getAttribute("href"), "/portfolio");
  assert.equal(traversal.querySelector(".page-traversal__next")?.getAttribute("href"), "/portfolio/admin-console");

  cleanup();
  render(await WorkDetail({ params: Promise.resolve({ slug: "automated-insights" }) }));
  assert.equal(screen.getByRole("navigation", { name: "Project navigation" }).querySelector(".page-traversal__previous"), null);
  assert.equal(screen.getByRole("link", { name: "All projects" }).getAttribute("href"), "/portfolio");

  cleanup();
  render(await WorkDetail({ params: Promise.resolve({ slug: "clabsi" }) }));
  assert.equal(
    screen.getByRole("link", { name: /Assessing patient risk/ }).getAttribute("href"),
    "https://www.ncbi.nlm.nih.gov/pubmed/29661634",
  );

  cleanup();
  render(await WorkDetail({ params: Promise.resolve({ slug: "nicol-family-story" }) }));
  assert.equal(screen.getByRole("heading", { level: 1 }).textContent, "The Nicol Family Story");
  assert.equal(
    screen.getByRole("link", { name: "family.snicol.com" }).getAttribute("href"),
    "https://family.snicol.com",
  );
  const family = screen.getByRole("navigation", { name: "Project navigation" });
  assert.equal(family.querySelector(".page-traversal__previous")?.getAttribute("href"), "/portfolio/snicol-com");
  assert.equal(family.querySelector(".page-traversal__next")?.getAttribute("href"), "/portfolio/leisel-rose");

  cleanup();
  render(await WorkDetail({ params: Promise.resolve({ slug: "leisel-rose" }) }));
  assert.equal(screen.getByRole("heading", { level: 1 }).textContent, "Leisel Rose");
  assert.equal(
    screen.getByRole("link", { name: "leiselrose.com" }).getAttribute("href"),
    "https://leiselrose.com",
  );
  const last = screen.getByRole("navigation", { name: "Project navigation" });
  assert.equal(last.querySelector(".page-traversal__previous")?.getAttribute("href"), "/portfolio/nicol-family-story");
  assert.equal(last.querySelector(".page-traversal__next"), null);

  cleanup();
  await assert.rejects(WorkDetail({ params: Promise.resolve({ slug: "missing" }) }));
});

test("the root layout wraps portfolio routes in the shared Work shell", () => {
  const rootLayout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
  assert.match(rootLayout, /import \{ PortfolioShell \} from "\.\/portfolio-shell"/);
  assert.match(rootLayout, /<PortfolioShell>\s*\{children\}\s*<\/PortfolioShell>/);
});

test("the projects count wraps under the heading instead of clipping", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  const heading = css.slice(css.indexOf(".section-heading {"), css.indexOf(".project-list"));
  assert.match(heading, /\.section-heading\s*\{[^}]*display:\s*flex;/);
  assert.match(heading, /\.section-heading\s*\{[^}]*flex-wrap:\s*wrap;/);
  assert.match(heading, /\.section-heading span\s*\{[^}]*flex:\s*none;/);
  assert.match(heading, /\.section-heading span\s*\{[^}]*max-width:\s*100%/);
  assert.doesNotMatch(heading, /text-overflow:\s*ellipsis|white-space:\s*nowrap/);
});
