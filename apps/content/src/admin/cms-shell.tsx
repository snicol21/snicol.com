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

  useEffect(() => {
    document.documentElement.classList.add("snicol-cms-portal");
    return () => {
      document.documentElement.classList.remove("snicol-cms-portal");
    };
  }, []);

  return (
    <div className="snicol-cms-shell">
      <ClosedNav />
      <SiteShell
        footer={!editor}
        menuItems={cmsMenuLinks}
        pathname={pathname}
        session={{ kind: "known", signedIn: true }}
      >
        <div className="snicol-cms-document">{children}</div>
      </SiteShell>
    </div>
  );
}
