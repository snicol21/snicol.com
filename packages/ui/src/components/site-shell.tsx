import type { ReactNode } from "react";
import { siteRoutes, type SiteSection } from "../site-routes";
import { SiteDisplayControl } from "./site-display-control";

export type SiteShellProps = {
  activeSection: SiteSection;
  children: ReactNode;
};

/**
 * The server-rendered instrument bar shared by every snicol.com app. Each
 * app passes its own `activeSection` from server-known layout data; the
 * shell never reads `window.location`, so it stays framework-agnostic.
 */
export function SiteShell({ activeSection, children }: SiteShellProps) {
  return (
    <div className="site-shell">
      <header className="site-shell-bar">
        <a className="site-shell-wordmark" href="/">
          Snicol
        </a>
        <nav className="site-shell-nav" aria-label="Primary">
          {siteRoutes.map((route) => {
            const isActive = route.id === activeSection;
            return (
              <a
                key={route.id}
                href={route.path}
                className="site-shell-route"
                data-active={isActive ? "true" : undefined}
                aria-current={isActive ? "page" : undefined}
              >
                <span className="site-shell-route-lamp" aria-hidden="true" />
                {route.label}
              </a>
            );
          })}
        </nav>
        <SiteDisplayControl />
      </header>
      {children}
    </div>
  );
}
