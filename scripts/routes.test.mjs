import assert from "node:assert/strict";
import { test } from "node:test";
import { owner, rewrites } from "./routes.mjs";

test("design and portfolio own their base paths and descendants; home owns everything else", () => {
  assert.equal(owner("/").name, "home");
  assert.equal(owner("/design").name, "design");
  assert.equal(owner("/design/catalog/button").name, "design");
  assert.equal(owner("/design/registry-proof").name, "design");
  assert.equal(owner("/design-not-a-route").name, "home");
  assert.equal(owner("/portfolio").name, "portfolio");
  assert.equal(owner("/portfolio/projects/example").name, "portfolio");
  assert.equal(owner("/portfolio/seed-mark.svg").name, "portfolio");
  assert.equal(owner("/portfolio-not-a-route").name, "home");
  assert.equal(owner("/missing").name, "home");
});

test("Vercel forwards exact and nested paths to each app without stripping basePath", () => {
  assert.deepEqual(rewrites({
    DESIGN_ORIGIN: "https://design.example.org",
    PORTFOLIO_ORIGIN: "https://portfolio.example.org",
    HOME_ORIGIN: "https://home.example.org",
  }), [
    { source: "/design", destination: "https://design.example.org/design" },
    { source: "/design/:path*", destination: "https://design.example.org/design/:path*" },
    { source: "/portfolio", destination: "https://portfolio.example.org/portfolio" },
    { source: "/portfolio/:path*", destination: "https://portfolio.example.org/portfolio/:path*" },
    { source: "/", destination: "https://home.example.org/" },
    { source: "/:path*", destination: "https://home.example.org/:path*" },
  ]);
});

test("generation rejects missing or path-bearing origins", () => {
  assert.throws(
    () => rewrites({ PORTFOLIO_ORIGIN: "https://portfolio.example.org", HOME_ORIGIN: "https://home.example.org" }),
    /DESIGN_ORIGIN is required/,
  );
  assert.throws(
    () =>
      rewrites({
        DESIGN_ORIGIN: "https://design.example.org",
        PORTFOLIO_ORIGIN: "https://portfolio.example.org/path",
        HOME_ORIGIN: "https://home.example.org",
      }),
    /PORTFOLIO_ORIGIN must be/,
  );
});
