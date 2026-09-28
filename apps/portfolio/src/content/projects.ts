export type PortfolioProject = {
  title: string;
  summary: string;
  tags: readonly string[];
  href: `/projects/${string}`;
  publicPath: `/portfolio/projects/${string}`;
  detail: string;
};

export const portfolioProjects = [
  {
    title: "Field Notes",
    summary: "A calmer way to collect observations, references, and next steps.",
    tags: ["Product", "Interface"],
    href: "/projects/example",
    publicPath: "/portfolio/projects/example",
    detail: "This small concept gives loose thoughts enough structure to become useful.",
  },
] as const satisfies readonly PortfolioProject[];
