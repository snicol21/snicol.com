import type { Metadata } from "next";
import type { ReactNode } from "react";
import { TooltipProvider } from "@snicol/ui/components/ui/tooltip";
import { themeBootstrapScript } from "@/components/theme-toggle";
import "./globals.css";

export const metadata: Metadata = {
  title: "Snicol | Design catalog",
  description:
    "The living catalog for @snicol/ui: tokens, type scale, component states, and accessibility notes.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
