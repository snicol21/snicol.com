export const siteRoutes = [
  { id: "home", label: "Home", path: "/" },
  { id: "work", label: "Work", path: "/portfolio" },
  { id: "design", label: "Design", path: "/design" },
] as const satisfies ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly path: string;
}>;

export type SiteRoute = (typeof siteRoutes)[number];
export type SiteSection = SiteRoute["id"];
