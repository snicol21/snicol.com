import type { Metadata } from "next";
import type { ReactNode } from "react";
import { TooltipProvider } from "@snicol/ui/components/ui/tooltip";
import { siteIcons } from "@snicol/ui/site-icons";
import { siteTitleConfig } from "@snicol/ui/site-title";
import { themeBootstrapScript } from "@snicol/ui/theme";
import { DesignShell } from "./design-shell";
import "./globals.css";

const titles = siteTitleConfig("Design");

export const metadata: Metadata = {
  title: titles,
  description:
    "The living catalog for @snicol/ui: tokens, type scale, component states, and accessibility notes.",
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
        <DesignShell>
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        </DesignShell>
      </body>
    </html>
  );
}
