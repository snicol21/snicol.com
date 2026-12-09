export const siteOrigin = "https://snicol.com";

export const siteTitleSuffix = "snicol.com";

export const siteTitleTemplate = `%s | ${siteTitleSuffix}`;

const socialImageWidth = 1200;
const socialImageHeight = 630;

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

type SiteSocialImage = {
  readonly path: string;
  readonly alt: string;
};

type PageMetadataExtra = {
  description?: string;
  robots?: PageRobots;
  path?: string;
};

export function siteSocialMetadata(image: SiteSocialImage) {
  const socialImage = {
    url: new URL(image.path, siteOrigin).href,
    width: socialImageWidth,
    height: socialImageHeight,
    alt: image.alt,
  };
  const openGraph = {
    type: "website" as const,
    siteName: siteTitleSuffix,
    locale: "en_US",
    images: [socialImage],
  };
  const twitter = {
    card: "summary_large_image" as const,
    images: [socialImage],
  };

  // A page that sets openGraph replaces the layout object, so the image has to travel with the title.
  function sitePageMetadata(page: string, extra?: PageMetadataExtra) {
    const description = extra?.description;
    const path = extra?.path;
    return {
      ...(description ? { description } : {}),
      ...(extra?.robots ? { robots: extra.robots } : {}),
      title: page,
      openGraph: {
        ...openGraph,
        title: page,
        ...(description ? { description } : {}),
        ...(path ? { url: new URL(path, siteOrigin).href } : {}),
      },
      twitter: {
        ...twitter,
        title: page,
        ...(description ? { description } : {}),
      },
    };
  }

  return {
    metadataBase: new URL(siteOrigin),
    openGraph,
    twitter,
    sitePageMetadata,
  };
}
