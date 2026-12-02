"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SiteShell } from "@snicol/ui/components/site-shell";
import { appPathname } from "@snicol/ui/site-routes";
import { catalog } from "@/content/catalog";

const designPaths = new Set([
  "/",
  "/motion",
  "/registry-proof",
  ...catalog.map((entry) => `/catalog/${entry.slug}`),
]);

export function DesignShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <SiteShell
      activeSection={designPaths.has(pathname) ? "design" : undefined}
      pathname={appPathname("/design", pathname)}
      session={{ kind: "discover" }}
    >
      {children}
    </SiteShell>
  );
}
