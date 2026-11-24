const routeLabels = {
  home: "Home",
  work: "Portfolio",
  blog: "Blog",
  design: "Design",
} as const;

export const siteRoutes = [
  { id: "home", label: routeLabels.home, path: "/" },
  { id: "work", label: routeLabels.work, path: "/portfolio" },
  { id: "blog", label: routeLabels.blog, path: "/blog" },
  { id: "design", label: routeLabels.design, path: "/design" },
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

/** Home, Portfolio, Blog, and Design, then About, Now, and Resume. */
export const siteFooterRoutes = [
  { id: "home", label: routeLabels.home, path: "/" },
  { id: "work", label: routeLabels.work, path: "/portfolio" },
  { id: "blog", label: routeLabels.blog, path: "/blog" },
  { id: "design", label: routeLabels.design, path: "/design" },
  { id: "about", label: "About", path: "/about" },
  { id: "now", label: "Now", path: "/now" },
  { id: "resume", label: "Resume", path: "/resume" },
] as const;

export const siteContacts = [
  { id: "email", label: "spencer.nicol@gmail.com", href: "mailto:spencer.nicol@gmail.com" },
  { id: "linkedin", label: "linkedin.com/in/snicol21", href: "https://www.linkedin.com/in/snicol21" },
  { id: "github", label: "github.com/snicol21", href: "https://github.com/snicol21" },
] as const;

export const siteCopyright = "© 2026 Spencer Nicol";

export type SiteRoute = (typeof siteRoutes)[number];
export type SiteSection = SiteRoute["id"];

export function siteRouteLabel(id: SiteSection): (typeof routeLabels)[SiteSection] {
  return routeLabels[id];
}

export type SiteMenuEntry = {
  readonly href: string;
  readonly label: string;
};
