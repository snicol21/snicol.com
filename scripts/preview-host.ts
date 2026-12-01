export type RelatedProject = {
  readonly project?: {
    readonly name?: string;
  };
  readonly preview?: {
    readonly branch?: string;
    readonly customEnvironment?: string;
  };
};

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

export function proxyPreviewOrigin(env: NodeJS.ProcessEnv): string | undefined {
  if (env.VERCEL_ENV !== "preview") return undefined;
  const host = relatedPreviewHost(env.VERCEL_RELATED_PROJECTS, "snicol-com-proxy");
  if (!host) return undefined;
  return `https://${host}`;
}

export function absolutePreviewLogin(location: string, env: NodeJS.ProcessEnv | undefined): string {
  if (!location.startsWith("/login")) return location;
  const origin = env ? proxyPreviewOrigin(env) : undefined;
  if (!origin) return location;
  return `${origin}${location}`;
}

export function previewServerActionOrigins(env: NodeJS.ProcessEnv): readonly string[] | undefined {
  if (env.VERCEL_ENV !== "preview") return undefined;
  const host = relatedPreviewHost(env.VERCEL_RELATED_PROJECTS, "snicol-com-proxy");
  if (!host) return undefined;
  return [host];
}

const passthroughPrefixes = ["/design", "/portfolio"] as const;

function isPassthrough(pathname: string): boolean {
  return passthroughPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

const contentPrefixes = ["/blog", "/notes", "/journal", "/cms", "/content-static"] as const;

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
}): PreviewRoutingDecision {
  if (input.vercelEnv !== "preview") return { kind: "next" };
  if (!safePath(input.pathname)) return { kind: "next" };

  const deploymentHost = platformHost(input.deploymentHost);
  const branchHost = branchAliasHost(input.branchHost);
  if (deploymentHost && branchHost && input.requestHost === deploymentHost && input.requestHost !== branchHost) {
    return { kind: "redirect", location: `https://${branchHost}${input.pathname}${input.search}` };
  }

  if (isPassthrough(input.pathname)) return { kind: "next" };
  const projectName = isContentPath(input.pathname) ? "snicol-com-content" : "snicol-com-home";
  const host = relatedPreviewHost(input.relatedProjects, projectName);
  if (!host || host === input.requestHost) return { kind: "next" };
  return { kind: "rewrite", destination: `https://${host}${input.pathname}${input.search}` };
}

export function previewRoutingResponse(request: Request, env: NodeJS.ProcessEnv): Response {
  const url = new URL(request.url);
  const decision = previewRoutingDecision({
    vercelEnv: env.VERCEL_ENV,
    relatedProjects: env.VERCEL_RELATED_PROJECTS,
    requestHost: url.host,
    deploymentHost: env.VERCEL_URL,
    branchHost: env.VERCEL_BRANCH_URL,
    pathname: url.pathname,
    search: url.search,
  });
  if (decision.kind === "redirect") return Response.redirect(decision.location, 307);
  if (decision.kind === "rewrite") {
    return new Response(null, { headers: { "x-middleware-rewrite": decision.destination } });
  }
  return new Response(null, { headers: { "x-middleware-next": "1" } });
}
