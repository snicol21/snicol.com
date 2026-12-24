import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/about",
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
const { AboutView } = await import("./about/page");
const { fallbackAboutPage } = await import("@/content/about-page");

const intro =
  "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should. I build design systems and front-end platforms at Mayo Clinic Platform. Off the clock, I'm a softball dad, a ballet chauffeur, and my son's biggest fan on the soccer sideline. I still play indoor soccer too. I'm quick, just older and a little short on wind.";

after(() => {
  cleanup();
  for (const [key, value] of restore) {
    if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
    else (globalThis as Record<string, unknown>)[key] = value;
  }
  dom.window.close();
});

test("About uses the shared page frame and only marks missing personal content", () => {
  const previousEnv = process.env.VERCEL_ENV;
  delete process.env.VERCEL_ENV;
  try {
    const { container } = render(<AboutView page={fallbackAboutPage} />);

    assert.equal(screen.queryByRole("navigation", { name: "Primary" }), null);
    assert.equal(screen.getByRole("navigation", { name: "Breadcrumb" }).querySelector("[aria-current='page']")?.textContent, "About");
    assert.equal(screen.getByText("About me").className, "section-label");
    assert.equal(screen.queryByRole("radiogroup"), null);
    assert.equal(screen.queryByRole("link", { name: "snicol.com, home" }), null);
    const title = screen.getByRole("heading", { name: "About", level: 1 });
    assert.equal(title.textContent, "About");
    const firstHeading = container.querySelector("h1, h2");
    assert.equal(firstHeading, title, "the h1 comes before any h2");
    assert.ok(title.closest(".resume-header"));
    assert.equal(title.closest(".resume-main"), null);
    assert.equal(
      screen.getByText("Spencer Nicol is a software engineer with an eye for design and a passion for automation.").className,
      "lede",
    );
    assert.ok(
      screen
        .getByText("Spencer Nicol is a software engineer with an eye for design and a passion for automation.")
        .closest(".resume-header"),
    );
    assert.equal(screen.getByText("From Salt Lake City.").className, "font-hand home-aside");

    assert.deepEqual(
      screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
      ["Contact", "Principal Platform Engineer", "Education", "Volunteering"],
    );
    assert.equal(screen.queryByRole("heading", { name: "This site" }), null);
    assert.equal(screen.queryByRole("heading", { name: "What I care about" }), null);
    assert.equal(screen.queryByRole("link", { name: "See the design system" }), null);
    assert.equal(screen.queryByText(/OurWardApp/), null);

    const role = screen.getByRole("heading", { name: "Principal Platform Engineer", level: 2 });
    const roleCard = role.closest("[data-slot='card']");
    assert.equal(roleCard?.querySelector("a"), null);
    assert.equal(roleCard?.querySelector("ul")?.nextElementSibling, null);
    assert.equal(roleCard?.classList.contains("snicol-lift"), false);
    assert.equal(roleCard?.classList.contains("snicol-press"), false);

    const main = container.querySelector(".resume-main");
    const sidebar = container.querySelector(".resume-sidebar");
    assert.ok(main instanceof HTMLElement);
    assert.ok(sidebar instanceof HTMLElement);
    assert.equal(main.contains(title), false);
    assert.ok(main.contains(screen.getByText("From Salt Lake City.")));
    assert.ok(sidebar.contains(screen.getByRole("heading", { name: "Contact", level: 2 })));
    assert.deepEqual(
      [...sidebar.querySelectorAll("ul.resume-contacts > li")].map((item) => item.textContent),
      ["spencer.nicol@gmail.com", "linkedin.com/in/snicol21", "github.com/snicol21"],
    );
    for (const card of container.querySelectorAll("[data-slot='card']")) {
      assert.equal(card.tagName, "DIV");
      assert.equal(card.classList.contains("snicol-lift"), false);
      assert.equal(card.classList.contains("snicol-press"), false);
    }

    assert.equal(screen.getByText(intro).textContent, intro);
    const bio = screen.getByText(intro);
    const resumeLink = screen.getByRole("link", { name: "See my resume" });
    assert.ok(
      (bio.compareDocumentPosition(resumeLink) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      "the page links sit under the bio",
    );
    assert.ok(
      (resumeLink.compareDocumentPosition(role) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      "the page links sit above the role card",
    );
    const linkRow = resumeLink.closest("p");
    assert.match(linkRow?.className ?? "", /resume-contacts/);
    assert.equal(
      linkRow?.textContent,
      "See my resume · What I'm building · See my work",
    );
    assert.equal(resumeLink.getAttribute("href"), "/resume");
    assert.match(resumeLink.className, /snicol-link/);
    assert.ok(main?.contains(resumeLink));
    assert.ok(main?.contains(role));
    assert.equal(
      screen.getByRole("link", { name: "What I'm building" }).getAttribute("href"),
      "/now",
    );
    assert.equal(screen.getByRole("link", { name: "See my work" }).getAttribute("href"), "/portfolio");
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
      screen.getByText(
        "Managed ward leaders' calendars with Calendly and started a booking site so members could schedule their own appointments.",
      ).textContent,
      "Managed ward leaders' calendars with Calendly and started a booking site so members could schedule their own appointments.",
    );

    for (const [name, src] of [
      ["Illustration of Spencer with his family beside a lake in autumn", "spencer_family_cartoon.jpg"],
      ["Illustration of Spencer and his son laughing over a fish on a dock", "spencer_fishing_cartoon.jpg"],
      ["Illustration of Spencer and his son at a soccer stadium", "spencer_stadium_cartoon.jpg"],
      ["Illustration of Spencer and his wife standing together", "spencer_couple_cartoon.jpg"],
    ] as const) {
      const image = screen.getByRole("img", { name });
      assert.equal(image.getAttribute("alt"), name);
      assert.match(image.getAttribute("src") ?? "", new RegExp(src));
    }
    const couple = screen.getByRole("img", {
      name: "Illustration of Spencer and his wife standing together",
    });
    assert.ok(sidebar.contains(couple));
    assert.equal(couple.closest(".resume-main"), null);
    const contactCard = screen.getByRole("heading", { name: "Contact", level: 2 }).closest("[data-slot='card']");
    assert.ok(contactCard);
    assert.ok(
      (contactCard.compareDocumentPosition(couple) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      "the couple illustration follows the contact card",
    );
    assert.equal(couple.getAttribute("width"), "864");
    assert.equal(couple.getAttribute("height"), "1152");
    assert.equal(couple.getAttribute("loading"), "lazy");
    assert.equal(
      screen.getByRole("img", { name: "Illustration of Spencer with his family beside a lake in autumn" }).getAttribute("loading"),
      null,
    );
    assert.equal(
      screen.getByRole("img", { name: "Illustration of Spencer and his son at a soccer stadium" }).getAttribute("loading"),
      "lazy",
    );

    const placeholders = container.querySelectorAll("[data-todo='spencer']");
    assert.deepEqual(
      [...placeholders].map((node) => node.getAttribute("data-placeholder")),
      ["contact"],
    );
    for (const placeholder of placeholders) {
      assert.match(placeholder.textContent ?? "", /TODO\(spencer\)/);
    }
  } finally {
    if (previousEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previousEnv;
    cleanup();
  }
});

test("About reuses the resume frame, columns, and sticky sidebar", () => {
  const page = readFileSync(new URL("./about/page.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  assert.match(page, /publishedAboutPage/);
  assert.match(page, /export const revalidate = 600/);
  assert.match(page, /className="resume about-page"/);
  assert.match(page, /className="resume-layout"/);
  assert.match(page, /className="resume-main"/);
  assert.match(page, /className="resume-sidebar"/);
  assert.match(page, /<SitePageHeader[\s\S]*className="resume-header"/);
  assert.match(page, /<ul className="resume-contacts">/);
  assert.doesNotMatch(page, /resume-column/);
  assert.match(css, /\.resume\s*\{[^}]*width:\s*100%;/);
  assert.match(css, /@media \(min-width: 64rem\)[\s\S]*\.resume-layout\s*\{[^}]*grid-template-columns:/);
  assert.match(css, /@media \(min-width: 64rem\)[\s\S]*\.resume-sidebar\s*\{[^}]*grid-column:\s*1;/);
  assert.match(css, /@media \(min-width: 64rem\)[\s\S]*\.resume-sidebar\s*\{[^}]*position:\s*sticky;/);
  assert.match(css, /@media \(min-width: 64rem\)[\s\S]*\.resume-main\s*\{[^}]*grid-column:\s*2;/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*\.resume\s*\{[^}]*gap:\s*var\(--snicol-space-4\);/);
  assert.match(css, /@media \(max-width: 47\.999rem\)[\s\S]*\.about-page \.about-photos\s*\{[^}]*order:\s*1;/);
  assert.match(css, /@media \(max-width: 47\.999rem\)[\s\S]*\.about-page \.resume-sidebar > \.portrait-card\s*\{[^}]*order:\s*2;/);
  assert.match(css, /@media \(max-width: 47\.999rem\)[\s\S]*\.about-page \.now-hero > \.resume-contacts\s*\{[^}]*order:\s*3;/);
  assert.match(css, /@media \(max-width: 47\.999rem\)[\s\S]*\.about-page \.now-list\s*\{[^}]*order:\s*4;/);
});

test("production hides the Spencer placeholders and keeps the public contact line", () => {
  const previousEnv = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = "production";
  try {
    const { container } = render(<AboutView page={fallbackAboutPage} />);
    assert.equal(container.querySelectorAll("[data-todo='spencer']").length, 0);
    assert.equal(screen.queryByText("TODO(spencer)"), null);
    assert.equal(screen.queryByText("Personal intro"), null);
    assert.equal(screen.getByText(intro).textContent, intro);
    assert.equal(screen.queryByText("Photo"), null);
    assert.equal(screen.queryByText("Preferred contact"), null);
    const contact = screen.getByRole("heading", { name: "Contact", level: 2 }).closest("[data-slot='card']");
    assert.deepEqual(
      [...(contact?.querySelectorAll("ul.resume-contacts > li") ?? [])].map((item) => item.textContent),
      ["spencer.nicol@gmail.com", "linkedin.com/in/snicol21", "github.com/snicol21"],
    );
    assert.equal(contact?.querySelector("p.resume-contacts"), null);
    const couple = screen.getByRole("img", {
      name: "Illustration of Spencer and his wife standing together",
    });
    assert.match(couple.getAttribute("src") ?? "", /spencer_couple_cartoon\.jpg/);
    assert.ok(container.querySelector(".resume-sidebar")?.contains(couple));
    assert.equal(
      screen.getByRole("link", { name: "See my resume" }).getAttribute("href"),
      "/resume",
    );
  } finally {
    if (previousEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previousEnv;
    cleanup();
  }
});
