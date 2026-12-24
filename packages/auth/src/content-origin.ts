import { siteOrigin } from "@snicol/ui/site-title";
import { derivedPreviewHost, relatedPreviewHost } from "../../../scripts/preview-host";

const contentProjectName = "snicol-com-content";
const platformHostPattern = /^snicol-com-[a-z0-9-]+\.vercel\.app$/;

function readEnv(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function originFrom(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    if (url.username || url.password || url.search || url.hash) return undefined;
    if (url.pathname !== "/" && url.pathname !== "") return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

function platformHost(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const host = value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "").toLowerCase();
  if (!platformHostPattern.test(host)) return undefined;
  return host;
}

function relatedContentHost(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    for (const item of parsed) {
      if (typeof item !== "object" || item === null) continue;
      const project = "project" in item ? item.project : undefined;
      const preview = "preview" in item ? item.preview : undefined;
      if (typeof project !== "object" || project === null || !("name" in project)) continue;
      if (project.name !== contentProjectName) continue;
      if (typeof preview !== "object" || preview === null) continue;
      const custom = "customEnvironment" in preview ? preview.customEnvironment : undefined;
      const branch = "branch" in preview ? preview.branch : undefined;
      const host = platformHost(typeof custom === "string" && custom ? custom : typeof branch === "string" ? branch : undefined);
      if (host?.includes("-git-")) return host;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Content API origin used by Home. Matches the suite's existing Content fetches:
 * `CONTENT_ORIGIN` when set, otherwise the public site origin, with a local
 * content port when this process is not running on Vercel.
 */
export function contentApiOrigin(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const configured = readEnv(env, "CONTENT_ORIGIN");
  if (configured) return originFrom(configured);
  if (env.VERCEL_ENV === "preview") {
    const derived = derivedPreviewHost(env, contentProjectName);
    if (derived) return `https://${derived}`;
    const related =
      relatedPreviewHost(readEnv(env, "VERCEL_RELATED_PROJECTS"), contentProjectName) ??
      relatedContentHost(readEnv(env, "VERCEL_RELATED_PROJECTS"));
    if (related) return `https://${related}`;
  }
  if (!readEnv(env, "VERCEL")) {
    const port = readEnv(env, "SNICOL_CONTENT_PORT") ?? "3004";
    if (!/^\d+$/.test(port)) return undefined;
    return `http://127.0.0.1:${port}`;
  }
  return siteOrigin;
}
