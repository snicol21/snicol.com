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
