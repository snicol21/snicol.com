"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SiteShell } from "@snicol/ui/components/site-shell";

export function ContentShell({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  const pathname = usePathname();
  return (
    <SiteShell pathname={pathname} session={{ kind: "known", signedIn }}>
      {children}
    </SiteShell>
  );
}
