"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SiteShell } from "@snicol/ui/components/site-shell";

export function HomeShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <SiteShell
      activeSection={pathname === "/" ? "home" : undefined}
      pathname={pathname}
      session={{ kind: "discover" }}
    >
      {children}
    </SiteShell>
  );
}
