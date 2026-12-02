import React, { type ReactNode } from "react";
import { siteRoutes, type SiteSection } from "../site-routes";
import { NavArt } from "./page-marks";

function SiteNavLink({
  href,
  label,
  active,
  mark,
}: {
  href: string;
  label: string;
  active: boolean;
  mark: ReactNode;
}) {
  return (
    <a
      href={href}
      className="site-shell-route snicol-bar"
      data-active={active ? "true" : undefined}
      aria-current={active ? "page" : undefined}
    >
      <span className="site-shell-route-lamp" aria-hidden="true" />
      {mark}
      {label}
    </a>
  );
}

export function SiteNav({ activeSection }: { activeSection?: SiteSection }) {
  return (
    <nav className="site-shell-nav" aria-label="Primary">
      {siteRoutes.map((route) => (
        <SiteNavLink
          key={route.id}
          href={route.path}
          label={route.label}
          active={route.id === activeSection}
          mark={<NavArt path={route.path} />}
        />
      ))}
    </nav>
  );
}
