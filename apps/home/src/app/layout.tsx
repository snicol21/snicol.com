import type { Metadata } from "next";
import type { ReactNode } from "react";
import { readCurrentSession } from "@snicol/auth/require-session";
import { siteIcons } from "@snicol/ui/site-icons";
import { themeBootstrapScript } from "@snicol/ui/theme";
import { HomeShell } from "./home-shell";
import "./globals.css";

// The bar shows the session. Prerendering would freeze the signed-out HTML.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Spencer Nicol | Software engineer",
  description:
    "Spencer Nicol is a software engineer in Salt Lake City with an eye for design and a passion for automation.",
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
