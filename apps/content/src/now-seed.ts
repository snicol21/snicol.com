import { siteRouteLabel } from "@snicol/ui/site-routes";

export const nowSeed = {
  lede: "What I'm building and what has my attention right now.",
  updatedAtLabel: "Last updated November 15, 2026.",
  items: [
    {
      category: "Building",
      title: "This site",
      body: `snicol.com and @snicol/ui, the design system behind it. ${siteRouteLabel("home")}, ${siteRouteLabel("work")} and ${siteRouteLabel("design")} share one theme, and any new site can pick it up by installing one package.`,
      href: "/design",
      linkLabel: "See the design system",
    },
    {
      category: "Building",
      title: "Automated Insights at Mayo Clinic Platform",
      body: "A research app that turns plain-language requests into patient cohorts. I lead a team of three engineers and own the front-end design.",
      href: "/resume",
      linkLabel: "See my resume",
    },
  ],
} as const;
