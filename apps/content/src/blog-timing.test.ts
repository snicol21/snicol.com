import assert from "node:assert/strict";
import { test } from "node:test";
import {
  blogTimingPhases,
  blogTimingPrefix,
  blogTimingRoutes,
  formatBlogTiming,
  logBlogTiming,
  timeBlogRender,
  type BlogTimingPhase,
  type BlogTimingRoute,
} from "./blog-timing";

const linePattern = /^\[blog-timing\] route=[a-z-]+ phase=[a-z]+ ms=\d+$/;

test("blog timing lines are prefix, route, phase, and whole milliseconds", () => {
  for (const route of blogTimingRoutes) {
    for (const phase of blogTimingPhases) {
      const line = formatBlogTiming(route, phase, 12.6);
      assert.equal(line, `${blogTimingPrefix} route=${route} phase=${phase} ms=13`);
      assert.match(line, linePattern);
    }
  }
});

test("blog timing durations are non-negative integers", () => {
  assert.equal(formatBlogTiming("blog", "find", 0), "[blog-timing] route=blog phase=find ms=0");
  assert.equal(formatBlogTiming("blog", "find", 0.4), "[blog-timing] route=blog phase=find ms=0");
  assert.equal(formatBlogTiming("blog", "find", 1.5), "[blog-timing] route=blog phase=find ms=2");
  assert.equal(formatBlogTiming("rss", "map", -8), "[blog-timing] route=rss phase=map ms=0");
  assert.equal(formatBlogTiming("sitemap", "render", Number.NaN), "[blog-timing] route=sitemap phase=render ms=0");
  assert.equal(
    formatBlogTiming("blog-post", "session", Number.POSITIVE_INFINITY),
    "[blog-timing] route=blog-post phase=session ms=0",
  );
});

test("blog timing logs the formatted line and nothing else", () => {
  const lines: string[] = [];
  const original = console.log;
  console.log = (line?: unknown, ...rest: unknown[]) => {
    assert.equal(rest.length, 0);
    assert.equal(typeof line, "string");
    lines.push(line as string);
  };
  try {
    logBlogTiming("blog-post-metadata", "find", 41.2);
  } finally {
    console.log = original;
  }
  assert.deepEqual(lines, ["[blog-timing] route=blog-post-metadata phase=find ms=41"]);
});

test("a blog route logs its render duration when the handler finishes or throws", async () => {
  const lines: string[] = [];
  const original = console.log;
  console.log = (line?: unknown) => {
    if (typeof line === "string" && line.startsWith(blogTimingPrefix)) lines.push(line);
  };
  try {
    assert.equal(await timeBlogRender("rss", async () => "feed"), "feed");
    await assert.rejects(
      timeBlogRender("sitemap", async () => {
        throw new Error("missing");
      }),
      /missing/,
    );
  } finally {
    console.log = original;
  }
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^\[blog-timing\] route=rss phase=render ms=\d+$/);
  assert.match(lines[1], /^\[blog-timing\] route=sitemap phase=render ms=\d+$/);
});

test("every public blog route and phase is a closed list", () => {
  const routes: readonly BlogTimingRoute[] = blogTimingRoutes;
  const phases: readonly BlogTimingPhase[] = blogTimingPhases;
  assert.deepEqual(routes, ["blog", "blog-post", "blog-post-metadata", "rss", "sitemap"]);
  assert.deepEqual(phases, ["session", "payload", "find", "map", "render"]);
});
