import assert from "node:assert/strict";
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
const { default: ResumePage } = await import("./resume/page");

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.close();
});

test("Resume renders the name and a Download PDF link without page-level shell controls", () => {
  render(<ResumePage />);

  assert.equal(screen.queryByRole("navigation"), null);
  assert.equal(screen.queryByRole("radiogroup"), null);
  assert.equal(screen.queryByRole("link", { name: "snicol.com, home" }), null);

  assert.equal(
    screen.getByRole("heading", { name: "Spencer Nicol", level: 1 }).textContent,
    "Spencer Nicol",
  );
  assert.equal(screen.getByText("Resume").className, "section-label");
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
    screen.getByText("Principal Platform Engineer, Salt Lake City, Utah").textContent,
    "Principal Platform Engineer, Salt Lake City, Utah",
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

  assert.deepEqual(
    screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ["Summary", "Experience", "Education", "Skills", "Publications", "Volunteering"],
  );
});
