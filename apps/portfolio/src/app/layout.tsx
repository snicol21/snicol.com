import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteIcons } from "@snicol/ui/site-icons";
import { siteTitleConfig } from "@snicol/ui/site-title";
import { themeBootstrapScript } from "@snicol/ui/theme";
import { PortfolioShell } from "./portfolio-shell";
import "./globals.css";

const titles = siteTitleConfig("Portfolio");

export const metadata: Metadata = {
  title: titles,
  description: "Selected digital products and systems by Snicol.",
  openGraph: { title: titles },
  twitter: { title: titles },
  icons: siteIcons,
};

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
