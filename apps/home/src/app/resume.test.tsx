import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/resume",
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
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}

const { cleanup, render, screen } = await import("@testing-library/react");
const { ResumeView } = await import("./resume/page");
const { fallbackResumePage } = await import("@/content/resume-page");

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("Resume renders the name and a Download PDF link without page-level shell controls", () => {
  render(<ResumeView page={fallbackResumePage} />);

  assert.equal(screen.queryByRole("navigation", { name: "Primary" }), null);
  assert.equal(screen.getByRole("navigation", { name: "Breadcrumb" }).querySelector("[aria-current='page']")?.textContent, "Resume");
  assert.equal(screen.getByText("About me").className, "section-label");
  assert.equal(screen.queryByRole("radiogroup"), null);
  assert.equal(screen.queryByRole("link", { name: "snicol.com, home" }), null);

  assert.equal(
    screen.getByRole("heading", { name: "Resume", level: 1 }).textContent,
    "Resume",
  );
  const download = screen.getByRole("link", { name: "Download PDF" });
  assert.equal(download.getAttribute("href"), "/resume.pdf");
  assert.equal(download.getAttribute("download"), "resume.pdf");

  assert.equal(
    screen.getByRole("link", { name: "spencer.nicol@gmail.com" }).getAttribute("href"),
    "mailto:spencer.nicol@gmail.com",
  );
  assert.equal(
    screen.getByRole("link", { name: "linkedin.com/in/snicol21" }).getAttribute("href"),
    "https://www.linkedin.com/in/snicol21",
  );
  assert.equal(
    screen.getByRole("link", { name: "github.com/snicol21" }).getAttribute("href"),
    "https://github.com/snicol21",
  );
  assert.equal(
    screen.getByText("Spencer Nicol, Principal Platform Engineer, Salt Lake City, Utah").textContent,
    "Spencer Nicol, Principal Platform Engineer, Salt Lake City, Utah",
  );
  assert.equal(
    screen.getByText(
      "Keep growing the Admin Console and SMART on FHIR integration work started in the previous role.",
    ).textContent,
    "Keep growing the Admin Console and SMART on FHIR integration work started in the previous role.",
  );
  assert.equal(
    screen
      .getByRole("link", {
        name: "Assessing patient risk of central line-associated bacteremia via machine learning",
      })
      .getAttribute("href"),
    "https://www.ncbi.nlm.nih.gov/pubmed/29661634",
  );
  assert.equal(
    screen
      .getByRole("link", {
        name: "Leveraging Internal Knowledge to Create a Central Line Associated Bloodstream Infection Surveillance and Reporting Tool",
      })
      .getAttribute("href"),
    "https://www.ajicjournal.org/article/S0196-6553(13)00406-9/abstract",
  );

  const sidebar = document.querySelector(".resume-sidebar");
  const column = document.querySelector(".resume-main");
  assert.ok(sidebar instanceof HTMLElement);
  assert.ok(column instanceof HTMLElement);
  const contact = screen.getByRole("heading", { name: "Contact", level: 2 });
  const skills = screen.getByRole("heading", { name: "Skills", level: 2 });
  assert.ok(sidebar.contains(contact));
  assert.ok(sidebar.contains(skills));
  const desk = screen.getByRole("img", {
    name: "Illustration of Spencer working at a laptop at his desk at home",
  });
  assert.equal(desk.getAttribute("alt"), "Illustration of Spencer working at a laptop at his desk at home");
  assert.match(desk.getAttribute("src") ?? "", /spencer_desk_cartoon\.jpg/);
  assert.equal(desk.getAttribute("width"), "1152");
  assert.equal(desk.getAttribute("height"), "864");
  assert.ok(sidebar.contains(desk));
  assert.equal(desk.closest(".resume-main"), null);
  assert.ok((contact.compareDocumentPosition(desk) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
  assert.ok((desk.compareDocumentPosition(skills) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
  assert.ok(column.contains(screen.getByRole("heading", { name: "Summary", level: 2 })));
  assert.ok(column.contains(screen.getByRole("heading", { name: "Experience", level: 2 })));
  assert.ok(column.contains(screen.getByRole("heading", { name: "Education", level: 2 })));
  assert.deepEqual(
    screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ["Contact", "Skills", "Summary", "Experience", "Education", "Publications", "Volunteering"],
  );
  for (const card of document.querySelectorAll("[data-slot='card']")) {
    assert.equal(card.tagName, "DIV");
    assert.equal(card.classList.contains("snicol-lift"), false);
    assert.equal(card.classList.contains("snicol-press"), false);
  }
  assert.match(screen.getByRole("link", { name: "spencer.nicol@gmail.com" }).className, /snicol-link/);
  assert.match(download.className, /snicol-lift/);
  for (const id of [
    "resume-contact",
    "resume-skills",
    "resume-summary",
    "resume-experience",
    "resume-education",
    "resume-publications",
    "resume-volunteering",
  ]) {
    assert.ok(document.getElementById(id), id);
  }
});

test("the resume page is rendered by the shared site shell", () => {
  const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
  const shell = readFileSync(new URL("./home-shell.tsx", import.meta.url), "utf8");
  const page = readFileSync(new URL("./resume/page.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  assert.match(layout, /<HomeShell/);
  assert.match(shell, /from "@snicol\/ui\/components\/site-shell"/);
  assert.match(shell, /<SiteShell/);
  assert.doesNotMatch(page, /SiteNav|site-shell-bar|Home \/ Work \/ Design/);
  assert.match(page, /resume-layout/);
  assert.match(page, /loadResumePage/);
  assert.match(page, /export const revalidate = 600/);
  assert.match(page, /SitePageHeader/);
  assert.match(page, /Download PDF/);
  for (const id of [
    "resume-contact",
    "resume-skills",
    "resume-summary",
    "resume-experience",
    "resume-education",
    "resume-publications",
    "resume-volunteering",
  ]) {
    assert.match(page, new RegExp(`id="${id}"`));
  }
  const revalidate = readFileSync(new URL("./api/revalidate/route.ts", import.meta.url), "utf8");
  assert.match(revalidate, /resumePageTag/);
  assert.match(revalidate, /revalidatePath\("\/resume"\)/);
  assert.match(css, /\.resume-layout\s*\{[^}]*display:\s*grid;/);
  assert.match(css, /\.resume\s*\{[^}]*gap:\s*var\(--snicol-space-6\);/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*\.resume\s*\{[^}]*gap:\s*var\(--snicol-space-4\);/);
  assert.match(css, /@media \(min-width: 64rem\)[\s\S]*\.resume-layout\s*\{[^}]*grid-template-columns:/);
  assert.match(css, /@media \(min-width: 64rem\)[\s\S]*\.resume-sidebar\s*\{[^}]*grid-column:\s*1;/);
  assert.match(css, /@media \(min-width: 64rem\)[\s\S]*\.resume-sidebar\s*\{[^}]*position:\s*sticky;/);
  assert.match(css, /@media \(min-width: 64rem\)[\s\S]*\.resume-main\s*\{[^}]*grid-column:\s*2;/);
  assert.match(css, /@media print[\s\S]*\.resume \.portrait-card\s*\{[^}]*display:\s*none;/);
});
