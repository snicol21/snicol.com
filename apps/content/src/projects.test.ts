import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { canDeletePosts, canEditPosts, canUpdatePosts, projectsReadAccess } from "./access";
import { motifForProject, Projects } from "./collections/Projects";
import { projectsSeed } from "./projects-seed";

const admin = { id: "1", roles: ["admin"] };
const editor = { id: "2", roles: ["editor"] };
const viewer = { id: "3", roles: ["viewer"] };
const granted = {
  blog: { read: true, update: true },
  note: { read: true, update: true },
  journal: { read: false, update: false },
};
const blogKey = { kind: "api-key", scopes: ["blog"], permissions: granted };

test("anonymous project reads see published projects only", () => {
  assert.deepEqual(projectsReadAccess(null), { _status: { equals: "published" } });
  assert.deepEqual(projectsReadAccess(undefined), { _status: { equals: "published" } });
  assert.equal(projectsReadAccess(admin), true);
  assert.equal(projectsReadAccess(editor), true);
  assert.equal(projectsReadAccess(viewer), true);
  assert.equal(projectsReadAccess(blogKey), true);
  assert.equal(canEditPosts(null), false);
  assert.equal(canUpdatePosts(viewer), false);
  assert.equal(canDeletePosts(editor), false);
  assert.equal(canEditPosts(editor), true);
});

test("the Projects collection matches Posts drafts, access, and CMS chrome", async () => {
  const source = await readFile(new URL("./collections/Projects.ts", import.meta.url), "utf8");
  assert.equal(Projects.slug, "projects");
  assert.equal(typeof Projects.versions === "object" && Projects.versions.drafts, true);
  assert.equal(Projects.admin?.components?.Description, "/admin/document#CmsDocumentHeader");
  assert.equal(Projects.admin?.components?.views?.list?.Component, "/admin/collection-list#CmsCollectionList");
  assert.match(source, /projectsReadAccess/);
  assert.match(source, /canEditPosts/);
  assert.match(source, /canUpdatePosts/);
  assert.match(source, /canDeletePosts/);
  assert.match(source, /name: "sortOrder"/);
  assert.match(source, /name: "motif"/);
  assert.match(source, /hasMany: true/);
  assert.match(source, /name: "readMore"/);
  assert.match(source, /name: "link"/);
});

test("project motifs fall back to the slug or a safe default", () => {
  assert.equal(motifForProject("clabsi", "other"), "clabsi");
  assert.equal(motifForProject(undefined, "hcposh"), "hcposh");
  assert.equal(motifForProject("nope", "custom-work"), "automated-insights");
});

test("the Projects seed keeps the eight public projects in order", () => {
  assert.deepEqual(
    projectsSeed.map((project) => project.slug),
    ["automated-insights", "design-system", "admin-console", "clabsi", "hcposh", "snicol-com", "nicol-family-story", "leisel-rose"],
  );
  assert.equal(projectsSeed[0]?.title, "Automated Insights");
  assert.equal(projectsSeed[0]?.label, "Mayo Clinic Platform, 2024 to now");
  assert.equal(
    projectsSeed[5]?.did,
    "Home, Portfolio and Design share @snicol/ui for their colors, type, motion and top bar, so a new site can take on the whole look by installing one package.",
  );
  assert.deepEqual(projectsSeed[1]?.builtWith, ["React", "Material UI", "Style Dictionary"]);
  assert.equal(projectsSeed[3]?.readMore?.[0]?.href, "https://www.ncbi.nlm.nih.gov/pubmed/29661634");
  assert.deepEqual(projectsSeed[5]?.link, { title: "Design catalog", href: "/design" });
  assert.equal(projectsSeed[6]?.title, "The Nicol Family Story");
  assert.deepEqual(projectsSeed[6]?.link, { title: "family.snicol.com", href: "https://family.snicol.com" });
  assert.equal(
    projectsSeed[6]?.summary,
    "Interactive 28-slide family history presentation featuring an animated Golden-Hour Twilight Oak family tree and video, plus a 6-view morphing genealogy explorer covering 140 verified ancestors across 14 generations.",
  );
  assert.equal(projectsSeed[7]?.title, "Leisel Rose");
  assert.deepEqual(projectsSeed[7]?.link, { title: "leiselrose.com", href: "https://leiselrose.com" });
  assert.equal(
    projectsSeed[7]?.summary,
    "A Gloss Noir nail art studio app and interactive Lookbook built for Leisel.",
  );
});
