import { siteSocialMetadata } from "@snicol/ui/site-title";

export const siteMetadata = siteSocialMetadata({
  path: "/og-home.png",
  alt: "Spencer Nicol. I build design systems and front-end platforms at Mayo Clinic Platform.",
});

export const feedTypes = { "application/rss+xml": "/blog/rss.xml" } as const;
