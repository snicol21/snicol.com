export const pageArtIds = [
  "blog",
  "til",
  "notes",
  "journal",
  "portfolio",
  "design",
  "cli",
  "about",
  "now",
  "resume",
  "login",
  "admin",
  "cms",
] as const;

export type PageArtId = (typeof pageArtIds)[number];

export type NavArtId = PageArtId | "home";

export function pageArtIdFromPath(path: string): PageArtId | undefined {
  for (const id of pageArtIds) {
    const prefix = `/${id}`;
    if (path === prefix || path.startsWith(`${prefix}/`)) return id;
  }
  return undefined;
}

export function navArtIdFromPath(path: string): NavArtId | undefined {
  if (path === "/") return "home";
  return pageArtIdFromPath(path);
}
