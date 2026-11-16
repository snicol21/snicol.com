"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SiteShell } from "@snicol/ui/components/site-shell";

const workPaths = new Set(["/", "/projects/example"]);

export function PortfolioShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <SiteShell activeSection={workPaths.has(pathname) ? "work" : undefined}>
      {children}
    </SiteShell>
  );
}
