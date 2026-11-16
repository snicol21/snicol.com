export const siteTitleSuffix = "snicol.com";

export const siteTitleTemplate = `%s | ${siteTitleSuffix}`;

export function siteTitle(page: string): string {
  return `${page} | ${siteTitleSuffix}`;
}

export function siteTitleConfig(page: string) {
  return {
    default: siteTitle(page),
    template: siteTitleTemplate,
  };
}

type PageRobots = {
  index?: boolean;
  follow?: boolean;
};

export function sitePageMetadata(
  page: string,
  extra?: { description?: string; robots?: PageRobots },
) {
  return {
    ...extra,
    title: page,
    openGraph: { title: page },
    twitter: { title: page },
  };
}
