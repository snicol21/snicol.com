import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { readCurrentSession } from "@snicol/auth/require-session";
import { siteIcons } from "@snicol/ui/site-icons";
import { siteViewport } from "@snicol/ui/site-viewport";
import { siteTitleConfig } from "@snicol/ui/site-title";
import { themeBootstrapScript } from "@snicol/ui/theme";
import { feedTypes, siteMetadata } from "@/site-metadata";
import { HomeShell } from "./home-shell";
import "./globals.css";

// The bar shows the session. Prerendering would freeze the signed-out HTML.
export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  ...siteViewport,
  viewportFit: "cover",
};

const titles = siteTitleConfig("Spencer Nicol");
const description =
  "Spencer Nicol builds design systems and front-end platforms at Mayo Clinic Platform. He is a softball dad and ballet chauffeur in Salt Lake City.";

export const metadata: Metadata = {
  metadataBase: siteMetadata.metadataBase,
  title: titles,
  description,
  openGraph: {
    ...siteMetadata.openGraph,
    title: titles,
    description,
    url: new URL("/", siteMetadata.metadataBase).href,
  },
  twitter: {
    ...siteMetadata.twitter,
    title: titles,
    description,
  },
  alternates: { types: feedTypes },
  icons: siteIcons,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const signedIn = (await readCurrentSession()) !== undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <HomeShell signedIn={signedIn}>{children}</HomeShell>
      </body>
    </html>
  );
}
