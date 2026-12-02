import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { pageIcons } from "@snicol/ui/site-icons";
import { siteViewport } from "@snicol/ui/site-viewport";
import { siteTitleConfig } from "@snicol/ui/site-title";
import { themeBootstrapScript } from "@snicol/ui/theme";
import { siteMetadata } from "@/site-metadata";
import { PortfolioShell } from "./portfolio-shell";
import "./globals.css";

const titles = siteTitleConfig("Portfolio");
const description =
  "Six projects by Spencer Nicol at Mayo Clinic Platform, Health Catalyst, and snicol.com. Each page covers what the project is and what he did on it.";

export const metadata: Metadata = {
  metadataBase: siteMetadata.metadataBase,
  title: titles,
  description,
  openGraph: {
    ...siteMetadata.openGraph,
    title: titles,
    description,
    url: new URL("/portfolio", siteMetadata.metadataBase).href,
  },
  twitter: {
    ...siteMetadata.twitter,
    title: titles,
    description,
  },
  icons: pageIcons("portfolio"),
};

export const viewport: Viewport = siteViewport;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <PortfolioShell>{children}</PortfolioShell>
      </body>
    </html>
  );
}
