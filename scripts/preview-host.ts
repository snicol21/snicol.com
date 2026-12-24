import { createHash } from "node:crypto";

const familyStoryOrigin = "https://family.snicol.com";

/** Permanent redirect target for `/family` and `/family/*`. Other paths stay on this site. */
export function familyStoryRedirectLocation(pathname: string, search = ""): string | undefined {
  if (pathname === "/family" || pathname === "/family/") {
    return `${familyStoryOrigin}/${search}`;
  }
  if (pathname.startsWith("/family/")) {
    return `${familyStoryOrigin}${pathname.slice("/family".length)}${search}`;
  }
  return undefined;
}

export type RelatedProject = {
  readonly project?: {
    readonly name?: string;
  };
  readonly preview?: {
    readonly branch?: string;
    readonly customEnvironment?: string;
  };
};

/** Public login. Used only when a preview cannot name the proxy branch host. */
const closedLoginOrigin = "https://snicol.com";

const proxyProjectName = "snicol-com-proxy";
const homeProjectName = "snicol-com-home";
const contentProjectName = "snicol-com-content";

const platformHostPattern = /^snicol-com-[a-z0-9-]+\.vercel\.app$/;

export type PreviewRoutingDecision =
  | { readonly kind: "next" }
  | { readonly kind: "redirect"; readonly location: string }
  | { readonly kind: "rewrite"; readonly destination: string };

export function readRelatedProjects(raw: string | undefined): readonly RelatedProject[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is RelatedProject => typeof item === "object" && item !== null);
  } catch {
    return [];
  }
}

/** A snicol.com Vercel host, including a deployment URL that is not a branch alias. */
export function platformHost(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const host = value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "").toLowerCase();
  if (!platformHostPattern.test(host)) return undefined;
  return host;
}

/** Branch aliases contain `-git-`. Production aliases such as `snicol-com-home.vercel.app` do not. */
export function branchAliasHost(value: string | undefined): string | undefined {
  const host = platformHost(value);
  if (!host || !host.includes("-git-")) return undefined;
  return host;
}

export function relatedPreviewHost(raw: string | undefined, projectName: string): string | undefined {
  for (const project of readRelatedProjects(raw)) {
    if (project.project?.name !== projectName) continue;
    return branchAliasHost(project.preview?.customEnvironment || project.preview?.branch);
  }
  return undefined;
}

function slugifyBranch(branch: string): string {
  return branch
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Vercel's git branch hostname. The hash is sha256(`git-${branch}${project}`),
 * and the label is shortened to 63 characters. `relatedProjects` is copied when
 * the deployment is created, so a sibling branch URL is often still empty.
 */
export function branchPreviewLabel(projectName: string, branch: string, teamSlug: string): string | undefined {
  if (!/^[a-z0-9-]+$/.test(projectName) || !/^[a-z0-9-]+$/.test(teamSlug)) return undefined;
  const slug = slugifyBranch(branch);
  if (!slug) return undefined;
  const deploymentName = `${projectName}-git-${slug}-${teamSlug}`;
  if (deploymentName.length <= 63) return deploymentName;
  const hash = createHash("sha256").update(`git-${branch}${projectName}`).digest("hex").slice(0, 6);
  const suffix = `${hash}-${teamSlug}`;
  const truncated = deploymentName.slice(0, 62 - suffix.length).replace(/-+$/, "");
  if (!truncated) return undefined;
  const label = `${truncated}-${suffix}`;
  if (label.length > 63) return undefined;
  return label;
}

/** Team slug from this deployment's unique `project-hash-team.vercel.app` URL. */
export function teamSlugFromDeploymentUrl(projectName: string | undefined, vercelUrl: string | undefined): string | undefined {
  if (!projectName || !/^[a-z0-9-]+$/.test(projectName)) return undefined;
  const host = platformHost(vercelUrl);
  if (!host) return undefined;
  const label = host.slice(0, -".vercel.app".length);
  const marker = `${projectName}-`;
  if (!label.startsWith(marker)) return undefined;
  const match = /^[a-z0-9]{9}-([a-z0-9-]+)$/.exec(label.slice(marker.length));
  const team = match?.[1];
  if (!team || team.startsWith("-") || team.endsWith("-")) return undefined;
  return team;
}

export function derivedPreviewHost(env: NodeJS.ProcessEnv, projectName: string): string | undefined {
  const branch = env.VERCEL_GIT_COMMIT_REF?.trim();
  const team = teamSlugFromDeploymentUrl(env.VERCEL_PROJECT_NAME, env.VERCEL_URL);
  if (!branch || !team) return undefined;
  const label = branchPreviewLabel(projectName, branch, team);
  if (!label) return undefined;
  return branchAliasHost(`${label}.vercel.app`);
}

function previewHost(env: NodeJS.ProcessEnv, projectName: string): string | undefined {
  return derivedPreviewHost(env, projectName) ?? relatedPreviewHost(env.VERCEL_RELATED_PROJECTS, projectName);
}

export function proxyPreviewOrigin(env: NodeJS.ProcessEnv): string | undefined {
  if (env.VERCEL_ENV !== "preview") return undefined;
  const host = previewHost(env, proxyProjectName);
  if (!host) return undefined;
  return `https://${host}`;
}

export function absolutePreviewLogin(location: string, env: NodeJS.ProcessEnv | undefined): string {
  if (!location.startsWith("/login")) return location;
  if (!env || env.VERCEL_ENV !== "preview") return location;
  return `${proxyPreviewOrigin(env) ?? closedLoginOrigin}${location}`;
}

export function previewServerActionOrigins(env: NodeJS.ProcessEnv): readonly string[] | undefined {
  if (env.VERCEL_ENV !== "preview") return undefined;
  const host = previewHost(env, proxyProjectName);
  if (!host) return undefined;
  return [host];
}

const passthroughPrefixes = ["/design", "/portfolio"] as const;

function isPassthrough(pathname: string): boolean {
  return passthroughPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

const contentPrefixes = ["/blog", "/til", "/notes", "/journal", "/cms", "/content-static"] as const;

function isContentPath(pathname: string): boolean {
  return contentPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function safePath(pathname: string): boolean {
  return pathname.startsWith("/") && !pathname.startsWith("//") && !pathname.includes("\\");
}

export function previewRoutingDecision(input: {
  readonly vercelEnv: string | undefined;
  readonly relatedProjects: string | undefined;
  readonly requestHost: string;
  readonly deploymentHost: string | undefined;
  readonly branchHost: string | undefined;
  readonly pathname: string;
  readonly search: string;
  readonly gitCommitRef?: string | undefined;
  readonly projectName?: string | undefined;
  readonly deploymentUrl?: string | undefined;
}): PreviewRoutingDecision {
  if (input.vercelEnv !== "preview") return { kind: "next" };
  if (!safePath(input.pathname)) return { kind: "next" };

  const deploymentHost = platformHost(input.deploymentHost);
  const branchHost = branchAliasHost(input.branchHost);
  if (deploymentHost && branchHost && input.requestHost === deploymentHost && input.requestHost !== branchHost) {
    return { kind: "redirect", location: `https://${branchHost}${input.pathname}${input.search}` };
  }

  if (isPassthrough(input.pathname)) return { kind: "next" };
  const projectName = isContentPath(input.pathname) ? contentProjectName : homeProjectName;
  const derived = input.gitCommitRef
    ? branchPreviewLabel(
        projectName,
        input.gitCommitRef,
        teamSlugFromDeploymentUrl(input.projectName, input.deploymentUrl) ?? "",
      )
    : undefined;
  const host =
    (derived ? branchAliasHost(`${derived}.vercel.app`) : undefined) ??
    relatedPreviewHost(input.relatedProjects, projectName);
  if (!host || host === input.requestHost) return { kind: "next" };
  return { kind: "rewrite", destination: `https://${host}${input.pathname}${input.search}` };
}

export function previewRoutingResponse(request: Request, env: NodeJS.ProcessEnv): Response {
  const url = new URL(request.url);
  const familyLocation = familyStoryRedirectLocation(url.pathname, url.search);
  if (familyLocation) return Response.redirect(familyLocation, 308);
  const decision = previewRoutingDecision({
    vercelEnv: env.VERCEL_ENV,
    relatedProjects: env.VERCEL_RELATED_PROJECTS,
    requestHost: url.host,
    deploymentHost: env.VERCEL_URL,
    branchHost: env.VERCEL_BRANCH_URL,
    pathname: url.pathname,
    search: url.search,
    gitCommitRef: env.VERCEL_GIT_COMMIT_REF,
    projectName: env.VERCEL_PROJECT_NAME,
    deploymentUrl: env.VERCEL_URL,
  });
  if (decision.kind === "redirect") return Response.redirect(decision.location, 307);
  if (decision.kind === "rewrite") {
    return new Response(null, { headers: { "x-middleware-rewrite": decision.destination } });
  }
  return new Response(null, { headers: { "x-middleware-next": "1" } });
}
