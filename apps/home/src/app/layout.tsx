import type { Metadata } from "next";
import type { ReactNode } from "react";
import { readCurrentSession } from "@snicol/auth/require-session";
import { siteIcons } from "@snicol/ui/site-icons";
import { siteTitleConfig } from "@snicol/ui/site-title";
import { themeBootstrapScript } from "@snicol/ui/theme";
import { HomeShell } from "./home-shell";
import "./globals.css";

// The bar shows the session. Prerendering would freeze the signed-out HTML.
export const dynamic = "force-dynamic";

const titles = siteTitleConfig("Spencer Nicol");

export const metadata: Metadata = {
  title: titles,
  description:
    "Spencer Nicol is a software engineer in Salt Lake City with an eye for design and a passion for automation.",
  openGraph: { title: titles },
  twitter: { title: titles },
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
