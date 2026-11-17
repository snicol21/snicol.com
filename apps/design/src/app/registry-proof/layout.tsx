import type { ReactNode } from "react";
import { siteMetadata } from "@/site-metadata";

export const metadata = siteMetadata.sitePageMetadata("Registry proof", {
  description:
    "The packaged @snicol/ui Button next to a local copy made by the shadcn CLI. Check that both behave the same before changing registry output.",
  path: "/design/registry-proof",
});

export default function RegistryProofLayout({ children }: { children: ReactNode }) {
  return children;
}
