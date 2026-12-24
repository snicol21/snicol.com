import assert from "node:assert/strict";
import { test } from "node:test";
import { owner, routes } from "./routes.mjs";
import {
  absolutePreviewLogin,
  branchPreviewLabel,
  previewRoutingDecision,
  previewRoutingResponse,
  previewServerActionOrigins,
  proxyPreviewOrigin,
  type PreviewRoutingDecision,
} from "./preview-host";

const home = "snicol-com-home-git-demo-spencer-nicols-projects.vercel.app";
const content = "snicol-com-content-git-demo-spencer-nicols-projects.vercel.app";
const proxy = "snicol-com-proxy-git-demo-spencer-nicols-projects.vercel.app";
const deployment = "snicol-com-proxy-abc123-spencer-nicols-projects.vercel.app";

const related = JSON.stringify([
  { project: { name: "snicol-com-home" }, preview: { branch: home } },
  { project: { name: "snicol-com-content" }, preview: { branch: `https://${content}/cms` } },
  { project: { name: "snicol-com-proxy" }, preview: { branch: proxy } },
  { project: { name: "snicol-com-evil" }, preview: { branch: "evil.example" } },
]);

function decide(pathname: string, overrides: Partial<Parameters<typeof previewRoutingDecision>[0]> = {}): PreviewRoutingDecision {
  return previewRoutingDecision({
    vercelEnv: "preview",
    relatedProjects: related,
    requestHost: proxy,
    deploymentHost: deployment,
    branchHost: proxy,
    pathname,
    search: "",
    ...overrides,
  });
}

test("production routing stays on the committed rewrites", () => {
  for (const pathname of ["/", "/login", "/cms", "/blog", "/design", "/portfolio"]) {
    assert.deepEqual(
      decide(pathname, { vercelEnv: "production" }),
      { kind: "next" },
      pathname,
    );
    assert.deepEqual(decide(pathname, { vercelEnv: undefined }), { kind: "next" }, pathname);
  }
  const env = { VERCEL_ENV: "production", VERCEL_RELATED_PROJECTS: related };
  assert.equal(proxyPreviewOrigin(env), undefined);
  assert.equal(absolutePreviewLogin("/login?next=%2Fcms", env), "/login?next=%2Fcms");
  assert.equal(previewServerActionOrigins(env), undefined);
});

test("a preview serves home and content from that pull request and leaves design and portfolio alone", () => {
  assert.deepEqual(decide("/login", { search: "?next=%2Fcms" }), {
    kind: "rewrite",
    destination: `https://${home}/login?next=%2Fcms`,
  });
  assert.deepEqual(decide("/"), { kind: "rewrite", destination: `https://${home}/` });
  assert.deepEqual(decide("/cms"), { kind: "rewrite", destination: `https://${content}/cms` });
  assert.deepEqual(decide("/cms/api/posts"), {
    kind: "rewrite",
    destination: `https://${content}/cms/api/posts`,
  });
  assert.deepEqual(decide("/blog/example"), {
    kind: "rewrite",
    destination: `https://${content}/blog/example`,
  });
  assert.deepEqual(decide("/content-static/_next/static/chunk.js"), {
    kind: "rewrite",
    destination: `https://${content}/content-static/_next/static/chunk.js`,
  });
  assert.deepEqual(decide("/design"), { kind: "next" });
  assert.deepEqual(decide("/design/catalog"), { kind: "next" });
  assert.deepEqual(decide("/portfolio/automated-insights"), { kind: "next" });
});

test("preview routing follows the shared route table", () => {
  for (const route of routes) {
    for (const prefix of route.prefixes) {
      assert.equal(owner(prefix).name, route.name);
      const decision = decide(prefix === "/" ? "/resume" : `${prefix}/child`);
      if (route.name === "design" || route.name === "portfolio") {
        assert.equal(decision.kind, "next", prefix);
      } else if (route.name === "content") {
        assert.equal(decision.kind, "rewrite", prefix);
        if (decision.kind === "rewrite") assert.match(decision.destination, new RegExp(`^https://${content}/`));
      } else {
        assert.equal(decision.kind, "rewrite", prefix);
        if (decision.kind === "rewrite") assert.match(decision.destination, new RegExp(`^https://${home}/`));
      }
    }
  }
});

test("a preview deployment URL redirects to the branch alias before sign-in", () => {
  assert.deepEqual(decide("/cms", { requestHost: deployment }), {
    kind: "redirect",
    location: `https://${proxy}/cms`,
  });
  assert.deepEqual(decide("/login", { requestHost: proxy }), {
    kind: "rewrite",
    destination: `https://${home}/login`,
  });
});

const team = "spencer-nicols-projects";
const knownAliases = [
  ["snicol-com-proxy", "cursor/team-efficiency-docs-f586", "snicol-com-proxy-git-cursor-team-588554-spencer-nicols-projects"],
  ["snicol-com-content", "cursor/team-efficiency-docs-f586", "snicol-com-content-git-cursor-te-2074de-spencer-nicols-projects"],
  ["snicol-com-home", "cursor/team-efficiency-docs-f586", "snicol-com-home-git-cursor-team-7b4637-spencer-nicols-projects"],
  ["snicol-com-portfolio", "cursor/team-efficiency-docs-f586", "snicol-com-portfolio-git-cursor-058b6e-spencer-nicols-projects"],
  ["snicol-com-design", "cursor/team-efficiency-docs-f586", "snicol-com-design-git-cursor-tea-1777fb-spencer-nicols-projects"],
  ["snicol-com-proxy", "cursor/preview-cms-signin-6c56", "snicol-com-proxy-git-cursor-prev-ce6fa2-spencer-nicols-projects"],
  ["snicol-com-content", "cursor/preview-cms-signin-6c56", "snicol-com-content-git-cursor-pr-df34d2-spencer-nicols-projects"],
  ["snicol-com-proxy", "main", "snicol-com-proxy-git-main-spencer-nicols-projects"],
] as const;

test("branch hosts match the aliases Vercel already issued", () => {
  for (const [project, branch, label] of knownAliases) {
    assert.equal(branchPreviewLabel(project, branch, team), label, `${project} ${branch}`);
  }
});

test("a missing relatedProjects snapshot still names the proxy branch host", () => {
  const branch = "cursor/preview-cms-signin-6c56";
  const proxyHost = "snicol-com-proxy-git-cursor-prev-ce6fa2-spencer-nicols-projects.vercel.app";
  const contentHost = "snicol-com-content-git-cursor-pr-df34d2-spencer-nicols-projects.vercel.app";
  const homeHost = "snicol-com-home-git-cursor-previ-9aeb3d-spencer-nicols-projects.vercel.app";
  const env = {
    VERCEL_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: branch,
    VERCEL_PROJECT_NAME: "snicol-com-content",
    VERCEL_URL: "snicol-com-content-69mntxuef-spencer-nicols-projects.vercel.app",
  };
  assert.equal(proxyPreviewOrigin(env), `https://${proxyHost}`);
  assert.equal(absolutePreviewLogin("/login?next=%2Fcms", env), `https://${proxyHost}/login?next=%2Fcms`);
  assert.equal(
    absolutePreviewLogin("/login?next=%2Fcms%2Fcollections%2Fposts", env),
    `https://${proxyHost}/login?next=%2Fcms%2Fcollections%2Fposts`,
  );
  assert.deepEqual(previewServerActionOrigins(env), [proxyHost]);
  assert.equal(
    absolutePreviewLogin("/login?next=%2Fcms", { VERCEL_ENV: "preview" }),
    "https://snicol.com/login?next=%2Fcms",
  );
  assert.equal(previewServerActionOrigins({ VERCEL_ENV: "preview" }), undefined);
  assert.deepEqual(
    decide("/cms", {
      relatedProjects: undefined,
      gitCommitRef: branch,
      projectName: "snicol-com-proxy",
      deploymentUrl: "snicol-com-proxy-ki59ym0e4-spencer-nicols-projects.vercel.app",
    }),
    { kind: "rewrite", destination: `https://${contentHost}/cms` },
  );
  assert.deepEqual(
    decide("/login", {
      relatedProjects: undefined,
      gitCommitRef: branch,
      projectName: "snicol-com-proxy",
      deploymentUrl: "snicol-com-proxy-ki59ym0e4-spencer-nicols-projects.vercel.app",
    }),
    { kind: "rewrite", destination: `https://${homeHost}/login` },
  );
});

test("unsafe hosts and missing related projects do not rewrite", () => {
  assert.deepEqual(
    decide("/login", {
      relatedProjects: JSON.stringify([
        { project: { name: "snicol-com-home" }, preview: { branch: "snicol-com-home.vercel.app" } },
      ]),
    }),
    { kind: "next" },
  );
  assert.deepEqual(
    decide("/cms", {
      relatedProjects: JSON.stringify([
        { project: { name: "snicol-com-content" }, preview: { branch: "https://evil.example/cms" } },
      ]),
    }),
    { kind: "next" },
  );
  assert.deepEqual(decide("/login", { relatedProjects: "not-json" }), { kind: "next" });
  assert.deepEqual(decide("//evil.example"), { kind: "next" });
  assert.deepEqual(decide("/login", { relatedProjects: undefined }), { kind: "next" });
});

test("the preview login and the server action allow the proxy branch only off production", () => {
  const preview = { VERCEL_ENV: "preview", VERCEL_RELATED_PROJECTS: related };
  assert.equal(proxyPreviewOrigin(preview), `https://${proxy}`);
  assert.equal(absolutePreviewLogin("/login?next=%2Fcms", preview), `https://${proxy}/login?next=%2Fcms`);
  assert.equal(absolutePreviewLogin("/admin", preview), "/admin");
  assert.deepEqual(previewServerActionOrigins(preview), [proxy]);
  assert.equal(absolutePreviewLogin("/login?next=%2Fcms", undefined), "/login?next=%2Fcms");
});

test("the middleware response is a pass-through outside preview and a rewrite inside it", () => {
  const request = new Request(`https://${proxy}/login?next=%2Fcms`);
  const production = previewRoutingResponse(request, {
    VERCEL_ENV: "production",
    VERCEL_RELATED_PROJECTS: related,
  });
  assert.equal(production.headers.get("x-middleware-next"), "1");
  assert.equal(production.headers.get("x-middleware-rewrite"), null);
  assert.equal(production.status, 200);

  const preview = previewRoutingResponse(request, {
    VERCEL_ENV: "preview",
    VERCEL_RELATED_PROJECTS: related,
    VERCEL_URL: deployment,
    VERCEL_BRANCH_URL: proxy,
  });
  assert.equal(preview.headers.get("x-middleware-rewrite"), `https://${home}/login?next=%2Fcms`);
  assert.equal(preview.headers.get("x-middleware-next"), null);
});

test("family story paths redirect to the standalone family site", () => {
  const production = previewRoutingResponse(new Request("https://snicol.com/family"), {
    VERCEL_ENV: "production",
  });
  assert.equal(production.status, 308);
  assert.equal(production.headers.get("location"), "https://family.snicol.com/");

  const nested = previewRoutingResponse(new Request(`https://${proxy}/family/slides?from=home`), {
    VERCEL_ENV: "preview",
    VERCEL_RELATED_PROJECTS: related,
    VERCEL_URL: deployment,
    VERCEL_BRANCH_URL: proxy,
  });
  assert.equal(nested.status, 308);
  assert.equal(nested.headers.get("location"), "https://family.snicol.com/slides?from=home");
});
