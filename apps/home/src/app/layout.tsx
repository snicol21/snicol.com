import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteIcons, siteManifest } from "@snicol/ui/site-icons";
import { themeBootstrapScript } from "@snicol/ui/theme";
import { HomeShell } from "./home-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spencer Nicol | Software engineer",
  description:
    "Spencer Nicol is a software engineer in Salt Lake City with an eye for design and a passion for automation.",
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
        <HomeShell>{children}</HomeShell>
      </body>
    </html>
  );
}
