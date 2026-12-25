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
  "uses",
  "resume",
  "login",
  "admin",
  "cms",
] as const;

export const menuArtIds = [...pageArtIds, "kindoo", "family-story", "leisel-rose"] as const;

export type PageArtId = (typeof pageArtIds)[number];
export type MenuArtId = (typeof menuArtIds)[number];

export type NavArtId = MenuArtId | "home";

export function pageArtIdFromPath(path: string): MenuArtId | undefined {
  if (path === "/account" || path.startsWith("/account/")) return "admin";
  for (const id of menuArtIds) {
    const prefix = `/${id}`;
    if (path === prefix || path.startsWith(`${prefix}/`)) return id;
  }
  return undefined;
}

export function navArtIdFromPath(path: string): NavArtId | undefined {
  if (path === "/") return "home";
  return pageArtIdFromPath(path);
}
