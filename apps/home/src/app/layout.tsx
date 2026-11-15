import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "@snicol/ui/components/site-shell";
import { siteIcons, siteManifest } from "@snicol/ui/site-icons";
import { themeBootstrapScript } from "@snicol/ui/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Snicol | Independent maker",
  description: "A small digital home for experiments and selected work.",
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
        <SiteShell activeSection="home">{children}</SiteShell>
      </body>
    </html>
  );
}
