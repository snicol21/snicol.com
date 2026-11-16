import type { ReactNode } from "react";
import { sitePageMetadata } from "@snicol/ui/site-title";

export const metadata = sitePageMetadata("Registry proof");

export default function RegistryProofLayout({ children }: { children: ReactNode }) {
  return children;
}
