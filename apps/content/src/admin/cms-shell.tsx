"use client";

import { useNav } from "@payloadcms/ui";
import { SiteShell } from "@snicol/ui/components/site-shell";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { cmsMenuLinks } from "./collection-nav";
import { shellMode } from "./shell-mode";

function ClosedNav() {
  const { navOpen, setNavOpen } = useNav();
  useEffect(() => {
    if (navOpen) setNavOpen(false);
  }, [navOpen, setNavOpen]);
  return null;
}

export function CmsShell({ children }: { children?: ReactNode }) {
  const pathname = usePathname() ?? "";
  const editor = shellMode(pathname) === "editor";

  return (
    <div className="snicol-cms-shell">
      <ClosedNav />
      <SiteShell
        footer={!editor}
        menuItems={cmsMenuLinks}
        pathname={pathname}
        session={{ kind: "known", signedIn: true }}
      >
        {children}
      </SiteShell>
    </div>
  );
}
