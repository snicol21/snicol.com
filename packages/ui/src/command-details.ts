export const commandPortfolioProjects = [
  { slug: "automated-insights", title: "Automated Insights" },
  { slug: "design-system", title: "Mayo Clinic Platform design system" },
  { slug: "admin-console", title: "Admin Console" },
  { slug: "clabsi", title: "Catching bloodstream infections sooner" },
  { slug: "hcposh", title: "HCPosh" },
  { slug: "snicol-com", title: "This site" },
  { slug: "nicol-family-story", title: "The Nicol Family Story" },
  { slug: "leisel-rose", title: "Leisel Rose" },
] as const;

export const commandDesignPages = [
  { slug: "motion", title: "Motion", href: "/design/motion" },
  { slug: "button", title: "Button", href: "/design/catalog/button" },
  { slug: "card", title: "Card", href: "/design/catalog/card" },
  { slug: "badge", title: "Badge", href: "/design/catalog/badge" },
  { slug: "separator", title: "Separator", href: "/design/catalog/separator" },
  { slug: "tabs", title: "Tabs", href: "/design/catalog/tabs" },
  { slug: "toggle-group", title: "Toggle Group", href: "/design/catalog/toggle-group" },
  { slug: "tooltip", title: "Tooltip", href: "/design/catalog/tooltip" },
] as const;

export type CommandTil = {
  readonly slug: string;
  readonly title: string;
};
