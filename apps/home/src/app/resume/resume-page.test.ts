import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("the Resume page loads the CMS global and keeps the shared header", async () => {
  const page = await readFile(new URL("./page.tsx", import.meta.url), "utf8");
  assert.match(page, /loadResumePage/);
  assert.match(page, /export const revalidate = 600/);
  assert.match(page, /SitePageHeader/);
  assert.match(page, /PageHeaderMark/);
  assert.match(page, /FramedPhoto/);
  assert.match(page, /Download PDF/);
  assert.match(page, /id="resume-contact"/);
  assert.match(page, /id="resume-skills"/);
  assert.match(page, /id="resume-summary"/);
  assert.match(page, /id="resume-experience"/);
  assert.match(page, /id="resume-education"/);
  assert.match(page, /id="resume-publications"/);
  assert.match(page, /id="resume-volunteering"/);
  assert.match(page, /routeCrumb\("\/resume", "current"\)/);
  assert.match(page, /pageIcons\("resume"\)/);
});
