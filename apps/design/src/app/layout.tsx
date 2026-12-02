import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { TooltipProvider } from "@snicol/ui/components/ui/tooltip";
import { pageIcons } from "@snicol/ui/site-icons";
import { siteViewport } from "@snicol/ui/site-viewport";
import { siteTitleConfig } from "@snicol/ui/site-title";
import { themeBootstrapScript } from "@snicol/ui/theme";
import { siteMetadata } from "@/site-metadata";
import { DesignShell } from "./design-shell";
import "./globals.css";

const titles = siteTitleConfig("Design");
const description =
  "The design catalog for @snicol/ui. Tokens, type scale, motion, component states, and accessibility notes for the components behind snicol.com.";

export const metadata: Metadata = {
  metadataBase: siteMetadata.metadataBase,
  title: titles,
  description,
  openGraph: {
    ...siteMetadata.openGraph,
    title: titles,
    description,
    url: new URL("/design", siteMetadata.metadataBase).href,
  },
  twitter: {
    ...siteMetadata.twitter,
    title: titles,
    description,
  },
  icons: pageIcons("design"),
};

export const viewport: Viewport = siteViewport;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <DesignShell>
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        </DesignShell>
      </body>
    </html>
  );
}
