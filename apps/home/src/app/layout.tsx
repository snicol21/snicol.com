import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "@snicol/ui/styles.css";

export const metadata: Metadata = {
  title: "Snicol | Independent maker",
  description: "A small digital home for experiments and selected work.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
