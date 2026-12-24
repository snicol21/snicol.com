import assert from "node:assert/strict";
import { test } from "node:test";
import { fallbackResumePage, loadResumePage, resumePageFromPayload } from "./resume-page";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function load(fetchImpl: typeof fetch) {
  const logs: unknown[][] = [];
  const previous = console.error;
  console.error = (...args: unknown[]) => {
    logs.push(args);
  };
  try {
    const page = await loadResumePage({ fetchImpl });
    return { page, logs };
  } finally {
    console.error = previous;
  }
}

const liveResume = {
  tagline: "Live tagline.",
  summary: "Live summary.",
  pdfUrl: "/custom-resume.pdf",
  skills: "TypeScript, React",
  experience: [
    {
      title: "Engineer",
      company: "Example",
      meta: "2024 · Remote",
      bullets: [{ text: "Shipped a feature." }],
    },
  ],
  education: [{ line: "A degree, A school, 2011" }],
  publications: [
    {
      title: "A paper",
      venue: "A journal, 2018.",
      url: "https://example.com/paper",
      bullets: [{ text: "Built the features." }],
    },
  ],
  volunteering: [
    {
      title: "Volunteer",
      company: "A group",
      meta: "2019 · Utah",
      bullets: [{ text: "Helped." }],
    },
  ],
};

test("a live Resume global renders its sections and PDF link", async () => {
  const { page, logs } = await load(async () => jsonResponse(liveResume));
  assert.equal(page.tagline, "Live tagline.");
  assert.equal(page.summary, "Live summary.");
  assert.equal(page.pdfUrl, "/custom-resume.pdf");
  assert.equal(page.skills, "TypeScript, React");
  assert.equal(page.experience[0]?.title, "Engineer");
  assert.equal(page.experience[0]?.bullets[0], "Shipped a feature.");
  assert.equal(page.education[0], "A degree, A school, 2011");
  assert.equal(page.publications[0]?.url, "https://example.com/paper");
  assert.equal(page.volunteering[0]?.company, "A group");
  assert.deepEqual(logs, []);
});

test("an empty PDF URL keeps the Download PDF button on /resume.pdf", async () => {
  const { page } = await load(async () => jsonResponse({ ...liveResume, pdfUrl: "  " }));
  assert.equal(page.pdfUrl, "/resume.pdf");
});

test("an empty or unreachable Resume global falls back to the current copy", async () => {
  const empty = await load(async () => jsonResponse({ tagline: "Empty", experience: [] }));
  assert.deepEqual(empty.page, fallbackResumePage);
  const down = await load(async () => jsonResponse({ message: "down" }, 503));
  assert.deepEqual(down.page, fallbackResumePage);
  const broken = await load(async () => {
    throw new Error("offline");
  });
  assert.deepEqual(broken.page, fallbackResumePage);
});

test("Resume payload parsing keeps the current PDF path when the field is missing", () => {
  const parsed = resumePageFromPayload({ ...liveResume, pdfUrl: null });
  assert.equal(parsed?.pdfUrl, "/resume.pdf");
});

test("the Resume fallback keeps the current tagline, skills, and PDF path", () => {
  assert.equal(fallbackResumePage.tagline, "Spencer Nicol, Principal Platform Engineer, Salt Lake City, Utah");
  assert.equal(
    fallbackResumePage.skills,
    "TypeScript, React, Redux, Lit, Node.js, Python, Git, Microsoft SQL Server, PowerShell, Azure DevOps, GitHub, data warehousing, Microsoft Excel, QlikView",
  );
  assert.equal(fallbackResumePage.pdfUrl, "/resume.pdf");
  assert.equal(fallbackResumePage.experience.length, 6);
  assert.equal(fallbackResumePage.publications.length, 2);
  assert.equal(fallbackResumePage.volunteering.length, 2);
});
