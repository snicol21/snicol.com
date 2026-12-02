"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SiteShell } from "@snicol/ui/components/site-shell";
import { appPathname } from "@snicol/ui/site-routes";
import { workProjects } from "../content/projects";

const workPaths = new Set<string>(["/", ...workProjects.map((project) => `/${project.slug}`)]);

export function PortfolioShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <SiteShell
      activeSection={workPaths.has(pathname) ? "work" : undefined}
      pathname={appPathname("/portfolio", pathname)}
      session={{ kind: "discover" }}
    >
      {children}
    </SiteShell>
  );
}
