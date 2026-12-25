import assert from "node:assert/strict";
import { test } from "node:test";
import { workProjects } from "./projects";
import {
  loadPortfolioProjects,
  motifForProject,
  withSeedProjects,
  workProjectFromList,
  workProjectFromPayload,
  workProjectsFromPayload,
} from "./projects-page";

test("motif mapping uses a valid motif, then the slug, then a safe fallback", () => {
  assert.equal(motifForProject("clabsi", "custom-work"), "clabsi");
  assert.equal(motifForProject(undefined, "hcposh"), "hcposh");
  assert.equal(motifForProject("nope", "custom-work"), "automated-insights");
});

test("payload mapping keeps published copy and drops drafts", () => {
  assert.equal(workProjectFromPayload({ _status: "draft", slug: "hidden", title: "Hidden", label: "x", summary: "x", did: "x" }), undefined);
  assert.deepEqual(
    workProjectFromPayload({
      _status: "published",
      slug: "custom-work",
      title: "Custom work",
      label: "Studio, 2026",
      summary: "A later project.",
      did: "Built it.",
      sortOrder: 8,
      motif: "nope",
      builtWith: ["TypeScript"],
    }),
    {
      slug: "custom-work",
      title: "Custom work",
      label: "Studio, 2026",
      summary: "A later project.",
      did: "Built it.",
      motif: "automated-insights",
      sortOrder: 8,
      builtWith: ["TypeScript"],
    },
  );
});

test("payload lists sort by sortOrder and ignore an empty collection", () => {
  assert.equal(workProjectsFromPayload({ docs: [] }), undefined);
  const mapped = workProjectsFromPayload({
    docs: [
      {
        _status: "published",
        slug: "second",
        title: "Second",
        label: "B",
        summary: "B",
        did: "B",
        sortOrder: 2,
        motif: "hcposh",
      },
      {
        _status: "published",
        slug: "first",
        title: "First",
        label: "A",
        summary: "A",
        did: "A",
        sortOrder: 1,
        motif: "clabsi",
      },
    ],
  });
  assert.deepEqual(
    mapped?.map((project) => project.slug),
    ["first", "second"],
  );
  assert.equal(workProjectFromList("first", mapped ?? [])?.previous, undefined);
  assert.equal(workProjectFromList("first", mapped ?? [])?.next?.slug, "second");
  assert.equal(workProjectFromList("second", mapped ?? [])?.previous?.slug, "first");
  assert.equal(workProjectFromList("second", mapped ?? [])?.next, undefined);
});

test("the loader falls back to the static eight when CMS is unreachable or empty", async () => {
  const unreachable = await loadPortfolioProjects({
    fetchImpl: async () => {
      throw new Error("offline");
    },
  });
  assert.deepEqual(
    unreachable.map((project) => project.slug),
    workProjects.map((project) => project.slug),
  );

  const empty = await loadPortfolioProjects({
    fetchImpl: async () => new Response(JSON.stringify({ docs: [] }), { status: 200 }),
  });
  assert.equal(empty[0]?.title, "Automated Insights");

  let requested = "";
  const live = await loadPortfolioProjects({
    fetchImpl: async (input) => {
      requested = String(input);
      return new Response(
        JSON.stringify({
          docs: [
            {
              _status: "published",
              slug: "automated-insights",
              title: "Automated Insights",
              label: "Mayo Clinic Platform, 2024 to now",
              summary: "A research app that turns plain-language requests into patient cohorts.",
              did: "I lead a team of three engineers building it. I own the front-end design, including real-time streaming responses and rich, interactive cohort views for researchers.",
              sortOrder: 0,
              motif: "automated-insights",
            },
          ],
        }),
        { status: 200 },
      );
    },
  });
  assert.equal(live.length, workProjects.length);
  assert.equal(live[0]?.slug, "automated-insights");
  assert.equal(live.at(-1)?.slug, "leisel-rose");
  assert.match(requested, /\/cms\/api\/projects/);
});

test("seed fill keeps CMS copy and adds any missing public project", () => {
  const filled = withSeedProjects([
    {
      slug: "automated-insights",
      title: "Automated Insights from CMS",
      label: "Mayo Clinic Platform, 2024 to now",
      summary: "A research app that turns plain-language requests into patient cohorts.",
      did: "I lead a team of three engineers building it.",
      motif: "automated-insights",
    },
    {
      slug: "later-work",
      title: "Later work",
      label: "Studio, 2026",
      summary: "A later project.",
      did: "Built it.",
      motif: "automated-insights",
    },
  ]);
  assert.equal(filled[0]?.title, "Automated Insights from CMS");
  assert.equal(filled.some((project) => project.slug === "nicol-family-story"), true);
  assert.equal(filled.some((project) => project.slug === "leisel-rose"), true);
  assert.equal(filled.at(-1)?.slug, "later-work");
});

test("the projects loader reads CONTENT_ORIGIN when it is set", async () => {
  const previous = process.env.CONTENT_ORIGIN;
  process.env.CONTENT_ORIGIN = "https://content.example.org";
  try {
    let requested = "";
    await loadPortfolioProjects({
      fetchImpl: async (input) => {
        requested = String(input);
        return new Response(JSON.stringify({ docs: [] }), { status: 200 });
      },
    });
    assert.equal(new URL(requested).origin, "https://content.example.org");
  } finally {
    if (previous === undefined) delete process.env.CONTENT_ORIGIN;
    else process.env.CONTENT_ORIGIN = previous;
  }
});
