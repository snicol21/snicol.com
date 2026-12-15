import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { siteIcons } from "@snicol/ui/site-icons";
import { siteViewport } from "@snicol/ui/site-viewport";
import { siteTitleConfig } from "@snicol/ui/site-title";
import { ThemeBootstrap } from "@snicol/ui/theme-bootstrap";
import { siteMetadata } from "@/site-metadata";
import { ContentShell } from "./content-shell";
import "./globals.css";

// Public blog HTML stays signed out so it can be cached. Notes and journal pages stay dynamic on their own.

const titles = siteTitleConfig("Blog");
const description = "Posts by Spencer Nicol.";

export const metadata: Metadata = {
  metadataBase: siteMetadata.metadataBase,
  title: titles,
  description,
  openGraph: {
    ...siteMetadata.openGraph,
    title: titles,
    description,
    url: new URL("/blog", siteMetadata.metadataBase).href,
  },
  twitter: {
    ...siteMetadata.twitter,
    title: titles,
    description,
  },
  icons: siteIcons,
};

export const viewport: Viewport = siteViewport;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeBootstrap />
      </head>
      <body>
        <ContentShell>{children}</ContentShell>
      </body>
    </html>
  );
}
