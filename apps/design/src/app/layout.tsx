import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "@snicol/ui/components/site-shell";
import { TooltipProvider } from "@snicol/ui/components/ui/tooltip";
import { siteIcons, siteManifest } from "@snicol/ui/site-icons";
import { themeBootstrapScript } from "@snicol/ui/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Snicol | Design catalog",
  description:
    "The living catalog for @snicol/ui: tokens, type scale, component states, and accessibility notes.",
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
        <SiteShell activeSection="design">
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        </SiteShell>
      </body>
    </html>
  );
}
