export const siteRoutes = [
  { id: "home", label: "Home", path: "/" },
  { id: "work", label: "Work", path: "/portfolio" },
  { id: "design", label: "Design", path: "/design" },
] as const satisfies ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly path: string;
}>;

/** Root-absolute paths. Plain anchors keep Next basePath from prefixing them. */
export const siteMenuRoutes = [
  ...siteRoutes,
  { id: "about", label: "About", path: "/about" },
  { id: "now", label: "Now", path: "/now" },
  { id: "resume", label: "Resume", path: "/resume" },
] as const satisfies ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly path: string;
}>;

export const signInRoute = { id: "sign-in", label: "Sign in", path: "/login" } as const;

export type SiteRoute = (typeof siteRoutes)[number];
export type SiteSection = SiteRoute["id"];
export type SiteMenuEntry = {
  readonly href: string;
  readonly label: string;
};
