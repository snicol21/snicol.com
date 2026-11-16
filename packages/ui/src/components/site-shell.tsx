"use client";

import type { ReactNode } from "react";
import type { SiteMenuEntry, SiteSection } from "../site-routes";
import { SiteDisplayControl } from "./site-display-control";
import { SiteMenu } from "./site-menu";
import { SiteNav } from "./site-nav";
import { useSiteSession, type SiteSession } from "./site-session";

export type { SiteMenuEntry, SiteSession };

export type SiteShellProps = {
  activeSection?: SiteSection;
  children: ReactNode;
  /** Extra menu links, after the public routes and before Sign in or Sign out. Omit private links when signed out. */
  menuItems?: readonly SiteMenuEntry[];
  /**
   * "known" is Home's server check. "discover" asks same-origin GET /api/session.
   * Omitted means signed out, which is the public bar.
   */
  session?: SiteSession;
};

function AccountLink() {
  return (
    <a className="site-shell-icon-button" href="/admin" aria-label="Account">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="5.5" r="2.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M3.5 13.25v-.3c0-1.9 2-3.2 4.5-3.2s4.5 1.3 4.5 3.2v.3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </a>
  );
}

export function SiteShell({
  activeSection,
  children,
  menuItems,
  session = { kind: "known", signedIn: false },
}: SiteShellProps) {
  const signedIn = useSiteSession(session);

  return (
    <div className="site-shell">
      <header className="site-shell-bar">
        <a className="site-shell-wordmark" href="/">
          Snicol
        </a>
        <SiteNav activeSection={activeSection} />
        <div className="site-shell-tools">
          <SiteDisplayControl />
          {signedIn ? <AccountLink /> : null}
          <SiteMenu activeSection={activeSection} menuItems={menuItems} signedIn={signedIn} />
        </div>
      </header>
      {children}
    </div>
  );
}
