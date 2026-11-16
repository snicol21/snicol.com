"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SiteShell } from "@snicol/ui/components/site-shell";

export function HomeShell({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const pathname = usePathname();

  return (
    <SiteShell
      activeSection={pathname === "/" ? "home" : undefined}
      pathname={pathname}
      session={{ kind: "known", signedIn }}
    >
      {children}
    </SiteShell>
  );
}
