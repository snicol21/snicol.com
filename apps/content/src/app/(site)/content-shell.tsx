"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SiteShell } from "@snicol/ui/components/site-shell";

export function ContentShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const activeSection = pathname === "/blog" || pathname.startsWith("/blog/") ? "blog" : undefined;
  return (
    <SiteShell activeSection={activeSection} pathname={pathname} session={{ kind: "discover" }}>
      {children}
    </SiteShell>
  );
}
