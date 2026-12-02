import type { PageMarkId } from "./page-mark-data";

export const siteManifest = "/site.webmanifest";

export const siteIcons = {
  icon: [
    { url: "/favicon.svg", type: "image/svg+xml" },
    { url: "/favicon.ico", sizes: "any" },
  ],
  apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  // metadata.manifest is emitted before the icon links. This entry keeps the manifest last.
  other: [{ rel: "manifest", url: siteManifest }],
};

export function pageIcons(id: PageMarkId) {
  return {
    icon: [
      { url: `/icons/${id}.svg`, type: "image/svg+xml" },
      { url: `/icons/${id}-32.png`, sizes: "32x32", type: "image/png" },
    ],
    apple: { url: `/icons/${id}-apple-touch.png`, sizes: "180x180" },
    other: [{ rel: "manifest", url: siteManifest }],
  };
}
