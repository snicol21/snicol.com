import type { Metadata } from "next";
import type { ReactNode } from "react";
import { themeBootstrapScript } from "@/theme-bootstrap";
import "./globals.css";

export const metadata: Metadata = {
  title: "Snicol | Independent maker",
  description: "A small digital home for experiments and selected work.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
