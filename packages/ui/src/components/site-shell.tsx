import type { ReactNode } from "react";
import type { SiteSection } from "../site-routes";
import { SiteDisplayControl } from "./site-display-control";
import { SiteNav } from "./site-nav";

export type SiteShellProps = {
  activeSection?: SiteSection;
  children: ReactNode;
};

export function SiteShell({ activeSection, children }: SiteShellProps) {
  return (
    <div className="site-shell">
      <header className="site-shell-bar">
        <a className="site-shell-wordmark" href="/">
          Snicol
        </a>
        <SiteNav activeSection={activeSection} />
        <SiteDisplayControl />
      </header>
      {children}
    </div>
  );
}
