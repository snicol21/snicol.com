import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "@snicol/ui/components/site-shell";
import { siteIcons, siteManifest } from "@snicol/ui/site-icons";
import { themeBootstrapScript } from "@snicol/ui/theme";
import "./globals.css";
import "@snicol/ui/styles.css";
import "@snicol/ui/fonts.css";

export const metadata: Metadata = {
  title: "Portfolio | Snicol",
  description: "Selected digital products and systems by Snicol.",
  icons: siteIcons,
  manifest: siteManifest,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <SiteShell activeSection="work">{children}</SiteShell>
      </body>
    </html>
  );
}
