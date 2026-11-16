import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { owner, redirectResponse, redirects, rewrites } from "./routes.mjs";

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
  assert.equal(owner("/robots.txt").name, "home");
  assert.equal(owner("/favicon.ico").name, "home");
  assert.equal(owner("/favicon.svg").name, "home");
  assert.equal(owner("/favicon-32.png").name, "home");
  assert.equal(owner("/apple-touch-icon.png").name, "home");
  assert.equal(owner("/icon-512.png").name, "home");
  assert.equal(owner("/site.webmanifest").name, "home");
  assert.equal(owner("/about").name, "home");
  assert.equal(owner("/resume").name, "home");
  assert.equal(owner("/resume.pdf").name, "home");
  assert.equal(owner("/work").name, "home");
  assert.equal(owner("/work/projects/example").name, "home");
  assert.equal(owner("/login").name, "home");
  assert.equal(owner("/logout").name, "home");
  assert.equal(owner("/admin").name, "home");
  assert.equal(owner("/admin/notes").name, "home");
  assert.equal(owner("/api").name, "home");
  assert.equal(owner("/api/session").name, "home");
});

test("only the exact /work path redirects temporarily to /portfolio", () => {
  assert.deepEqual(redirects, [{ source: "/work", destination: "/portfolio", permanent: false }]);
  assert.deepEqual(redirectResponse("/work"), { status: 307, location: "/portfolio" });
  assert.deepEqual(redirectResponse("/work", "?from=alias"), {
    status: 307,
    location: "/portfolio?from=alias",
  });
  assert.equal(redirectResponse("/work/"), null);
  assert.equal(redirectResponse("/work/projects/example"), null);
  assert.equal(redirectResponse("/workspace"), null);
  assert.equal(redirectResponse("/portfolio"), null);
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

test("committed proxy config is the generated redirect plus the production rewrites", async () => {
  const committed = JSON.parse(await readFile(new URL("../apps/proxy/vercel.json", import.meta.url), "utf8"));
  assert.deepEqual(committed, {
    $schema: "https://openapi.vercel.sh/vercel.json",
    ignoreCommand: 'node "$(git rev-parse --show-toplevel)/scripts/vercel-ignore.mjs" apps/proxy',
    redirects,
    rewrites: rewrites({
      DESIGN_ORIGIN: "https://snicol-com-design.vercel.app",
      PORTFOLIO_ORIGIN: "https://snicol-com-portfolio.vercel.app",
      HOME_ORIGIN: "https://snicol-com-home.vercel.app",
    }),
  });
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
