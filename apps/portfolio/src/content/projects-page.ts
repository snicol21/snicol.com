import { cache } from "react";
import { contentApiOrigin } from "@snicol/auth/content-origin";
import { projectMotifIds, type ProjectMotifId } from "@snicol/ui/components/media-frame";
import { siteOrigin } from "@snicol/ui/site-title";
import { workProjects, type WorkLink, type WorkProject } from "./projects";

const timeoutMs = 2000;
const revalidateSeconds = 600;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const fallbackMotif: ProjectMotifId = "automated-insights";

export const portfolioProjectsTag = "portfolio-projects";

type LoadPortfolioProjectsOptions = {
  readonly fetchImpl?: typeof fetch;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function optionalText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function isProjectMotifId(value: unknown): value is ProjectMotifId {
  return projectMotifIds.some((id) => id === value);
}

export function motifForProject(motif: unknown, slug: string): ProjectMotifId {
  if (isProjectMotifId(motif)) return motif;
  if (isProjectMotifId(slug)) return slug;
  return fallbackMotif;
}

function workLink(value: unknown): WorkLink | undefined {
  if (!isRecord(value)) return undefined;
  const title = optionalText(value.title);
  const href = optionalText(value.href);
  if (!title || !href) return undefined;
  return { title, href };
}

function workLinks(value: unknown): readonly WorkLink[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const links: WorkLink[] = [];
  for (const entry of value) {
    const link = workLink(entry);
    if (!link) return undefined;
    links.push(link);
  }
  return links;
}

function builtWithItems(value: unknown): readonly string[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const items: string[] = [];
  for (const entry of value) {
    const text = optionalText(entry);
    if (!text) return undefined;
    items.push(text);
  }
  return items;
}

function sortOrderOf(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function workProjectFromPayload(doc: unknown): (WorkProject & { readonly sortOrder: number }) | undefined {
  if (!isRecord(doc)) return undefined;
  if (doc._status !== undefined && doc._status !== "published") return undefined;
  const slug = optionalText(doc.slug);
  const title = optionalText(doc.title);
  const label = optionalText(doc.label);
  const summary = optionalText(doc.summary);
  const did = optionalText(doc.did);
  if (!slug || !slugPattern.test(slug) || !title || !label || !summary || !did) return undefined;
  const builtWith = builtWithItems(doc.builtWith);
  if (Array.isArray(doc.builtWith) && doc.builtWith.length > 0 && !builtWith) return undefined;
  const readMore = workLinks(doc.readMore);
  if (Array.isArray(doc.readMore) && doc.readMore.length > 0 && !readMore) return undefined;
  const link = workLink(doc.link);
  return {
    slug,
    title,
    label,
    summary,
    did,
    motif: motifForProject(doc.motif, slug),
    sortOrder: sortOrderOf(doc.sortOrder),
    ...(builtWith ? { builtWith } : {}),
    ...(readMore ? { readMore } : {}),
    ...(link ? { link } : {}),
  };
}

export function workProjectsFromPayload(payload: unknown): readonly WorkProject[] | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.docs)) return undefined;
  const projects: Array<WorkProject & { readonly sortOrder: number }> = [];
  for (const doc of payload.docs) {
    const project = workProjectFromPayload(doc);
    if (project) projects.push(project);
  }
  if (projects.length === 0) return undefined;
  projects.sort((left, right) => left.sortOrder - right.sortOrder || left.slug.localeCompare(right.slug));
  return projects.map((project) => ({
    slug: project.slug,
    title: project.title,
    label: project.label,
    summary: project.summary,
    did: project.did,
    motif: project.motif,
    ...(project.builtWith ? { builtWith: project.builtWith } : {}),
    ...(project.readMore ? { readMore: project.readMore } : {}),
    ...(project.link ? { link: project.link } : {}),
  }));
}

/** Keep CMS copy when it is present, and fill any missing public seed project. */
export function withSeedProjects(live: readonly WorkProject[]): readonly WorkProject[] {
  const bySlug = new Map(live.map((project) => [project.slug, project]));
  const merged = workProjects.map((seed) => bySlug.get(seed.slug) ?? seed);
  for (const project of live) {
    if (!workProjects.some((seed) => seed.slug === project.slug)) merged.push(project);
  }
  return merged;
}

export function workProjectFromList(slug: string, projects: readonly WorkProject[]) {
  const index = projects.findIndex((project) => project.slug === slug);
  if (index < 0) return null;
  const project = projects[index];
  if (!project) return null;
  return {
    project,
    previous: index > 0 ? projects[index - 1] : undefined,
    next: index < projects.length - 1 ? projects[index + 1] : undefined,
  };
}

function publishedProjectsUrl(): string {
  const url = new URL("/cms/api/projects", contentApiOrigin() ?? siteOrigin);
  url.searchParams.set("depth", "0");
  url.searchParams.set("draft", "false");
  url.searchParams.set("limit", "100");
  url.searchParams.set("sort", "sortOrder");
  url.searchParams.set("where[_status][equals]", "published");
  return url.href;
}

function logFailure(detail: { readonly status?: number; readonly reason?: string }): void {
  console.error({ source: "portfolio-projects", ...detail });
}

export async function loadPortfolioProjects(options?: LoadPortfolioProjectsOptions): Promise<readonly WorkProject[]> {
  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  try {
    const response = await fetchImpl(publishedProjectsUrl(), {
      next: { revalidate: revalidateSeconds, tags: [portfolioProjectsTag] },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      logFailure({ status: response.status });
      return workProjects;
    }
    const payload: unknown = await response.json();
    const projects = workProjectsFromPayload(payload);
    if (!projects) {
      logFailure({ reason: "unexpected-payload" });
      return workProjects;
    }
    return withSeedProjects(projects);
  } catch (error) {
    logFailure({ reason: error instanceof Error ? error.name : "Error" });
    return workProjects;
  }
}

export const publishedPortfolioProjects = cache(async (): Promise<readonly WorkProject[]> => loadPortfolioProjects());
