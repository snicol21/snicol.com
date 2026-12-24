import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { resumeSeed } from "./resume-seed";

test("the Resume global is public to read, writable like Uses, and revalidates Home", async () => {
  const source = await readFile(new URL("./globals/Resume.ts", import.meta.url), "utf8");
  assert.match(source, /slug: "resume"/);
  assert.match(source, /resumeReadAccess/);
  assert.match(source, /resumeUpdateAccess/);
  assert.match(source, /sendHomeRevalidate/);
  assert.match(source, /name: "tagline"/);
  assert.match(source, /name: "summary"/);
  assert.match(source, /name: "pdfUrl"/);
  assert.match(source, /name: "skills"/);
  assert.match(source, /name: "experience"/);
  assert.match(source, /name: "education"/);
  assert.match(source, /name: "publications"/);
  assert.match(source, /name: "volunteering"/);
});

test("the Resume seed keeps the current public copy", () => {
  assert.equal(resumeSeed.tagline, "Spencer Nicol, Principal Platform Engineer, Salt Lake City, Utah");
  assert.equal(
    resumeSeed.summary,
    "I've spent more than a decade building software in healthcare, from data architecture to full-stack web apps. I like finding simple answers to complex problems, and letting the computer do the work it should.",
  );
  assert.equal(resumeSeed.pdfUrl, "/resume.pdf");
  assert.equal(
    resumeSeed.skills,
    "TypeScript, React, Redux, Lit, Node.js, Python, Git, Microsoft SQL Server, PowerShell, Azure DevOps, GitHub, data warehousing, Microsoft Excel, QlikView",
  );
  assert.equal(resumeSeed.experience[0]?.title, "Principal Platform Engineer");
  assert.equal(resumeSeed.education[0]?.line, "Full-Stack Web Development, DevMountain, 2017");
  assert.equal(
    resumeSeed.publications[0]?.url,
    "https://www.ncbi.nlm.nih.gov/pubmed/29661634",
  );
  assert.equal(resumeSeed.volunteering[1]?.title, "Missionary");
});
