import type { ReactNode } from "react";
import type { SiteMenuEntry, SiteSection } from "../site-routes";
import { SiteDisplayControl } from "./site-display-control";
import { SiteMenu } from "./site-menu";
import { SiteNav } from "./site-nav";

export type { SiteMenuEntry };

export type SiteShellProps = {
  activeSection?: SiteSection;
  children: ReactNode;
  /** Extra menu links, after the public routes and before Sign in. Omit private links when signed out. */
  menuItems?: readonly SiteMenuEntry[];
};

export function SiteShell({ activeSection, children, menuItems }: SiteShellProps) {
  return (
    <div className="site-shell">
      <header className="site-shell-bar">
        <a className="site-shell-wordmark" href="/">
          Snicol
        </a>
        <SiteNav activeSection={activeSection} />
        <div className="site-shell-tools">
          <SiteDisplayControl />
          <SiteMenu activeSection={activeSection} menuItems={menuItems} />
        </div>
      </header>
      {children}
    </div>
  );
}
