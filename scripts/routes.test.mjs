import assert from "node:assert/strict";
import { test } from "node:test";
import { owner, rewrites } from "./routes.mjs";

test("portfolio owns its base path and descendants; home owns everything else", () => {
  assert.equal(owner("/").name, "home");
  assert.equal(owner("/portfolio").name, "portfolio");
  assert.equal(owner("/portfolio/projects/example").name, "portfolio");
  assert.equal(owner("/portfolio/seed-mark.svg").name, "portfolio");
  assert.equal(owner("/portfolio-not-a-route").name, "home");
  assert.equal(owner("/missing").name, "home");
});

test("Vercel forwards exact and nested paths to each app without stripping basePath", () => {
  assert.deepEqual(rewrites({
    PORTFOLIO_ORIGIN: "https://portfolio.example.org",
    HOME_ORIGIN: "https://home.example.org",
  }), [
    { source: "/portfolio", destination: "https://portfolio.example.org/portfolio" },
    { source: "/portfolio/:path*", destination: "https://portfolio.example.org/portfolio/:path*" },
    { source: "/", destination: "https://home.example.org/" },
    { source: "/:path*", destination: "https://home.example.org/:path*" },
  ]);
});

test("generation rejects missing or path-bearing origins", () => {
  assert.throws(() => rewrites({ PORTFOLIO_ORIGIN: "https://portfolio.example.org" }), /HOME_ORIGIN is required/);
  assert.throws(() => rewrites({ PORTFOLIO_ORIGIN: "https://portfolio.example.org/path", HOME_ORIGIN: "https://home.example.org" }), /PORTFOLIO_ORIGIN must be/);
});
