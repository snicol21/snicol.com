export const siteManifest = "/site.webmanifest";

export const siteIcons = {
  icon: [
    { url: "/favicon.svg", type: "image/svg+xml" },
    { url: "/favicon.ico", sizes: "any" },
  ],
  apple: "/apple-touch-icon.png",
  // metadata.manifest is emitted before the icon links. This entry keeps the manifest last.
  other: [{ rel: "manifest", url: siteManifest }],
};
