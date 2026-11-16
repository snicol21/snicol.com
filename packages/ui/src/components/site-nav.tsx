"use client";

import { siteRoutes, type SiteSection } from "../site-routes";
import { useBoop } from "../use-boop";

const navBoop = {
  x: 1,
  y: -1,
  rotation: -6,
  scale: 1.02,
  timing: 160,
} as const;

function SiteNavLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  const boop = useBoop(navBoop);

  return (
    <a
      href={href}
      className={`site-shell-route ${boop.className}`}
      style={boop.style}
      data-booped={boop.dataBooped}
      data-active={active ? "true" : undefined}
      aria-current={active ? "page" : undefined}
      onMouseEnter={boop.onMouseEnter}
      onFocus={boop.onFocus}
    >
      <span className="site-shell-route-lamp" aria-hidden="true" />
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
        />
      ))}
    </nav>
  );
}
