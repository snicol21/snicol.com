export const siteThemeColors = {
  light: "#fbfaf7",
  dark: "#12151c",
} as const;

export const siteViewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: siteThemeColors.light },
    { media: "(prefers-color-scheme: dark)", color: siteThemeColors.dark },
  ],
  viewportFit: "cover" as const,
};
