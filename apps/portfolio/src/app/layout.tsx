import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "@snicol/ui/styles.css";
import "@snicol/ui/fonts.css";

export const metadata: Metadata = {
  title: "Portfolio | Snicol",
  description: "Selected digital products and systems by Snicol.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
