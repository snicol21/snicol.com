import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { readVerifiedSession } from "@snicol/auth/require-session";
import { siteIcons } from "@snicol/ui/site-icons";
import { siteViewport } from "@snicol/ui/site-viewport";
import { siteTitleConfig } from "@snicol/ui/site-title";
import { themeBootstrapScript } from "@snicol/ui/theme";
import { timeBlogSession } from "@/blog-timing";
import { siteMetadata } from "@/site-metadata";
import { ContentShell } from "./content-shell";
import "./globals.css";

export const dynamic = "force-dynamic";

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

export default async function RootLayout({ children }: { children: ReactNode }) {
  const signedIn = (await timeBlogSession(() => readVerifiedSession())) !== undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <ContentShell signedIn={signedIn}>{children}</ContentShell>
      </body>
    </html>
  );
}
