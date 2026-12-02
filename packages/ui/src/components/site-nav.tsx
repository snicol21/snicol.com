import React, { type ReactNode } from "react";
import { siteRoutes, type SiteSection } from "../site-routes";
import { PageMark } from "./page-marks";

const homeAvatarSrc = "/spencer_profile_cartoon.jpg";

function HomeNavAvatar() {
  return (
    <span aria-hidden="true" className="site-shell-nav-avatar">
      <img alt="" height={16} src={homeAvatarSrc} width={16} />
    </span>
  );
}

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
          mark={
            route.path === "/" ? (
              <HomeNavAvatar />
            ) : (
              <PageMark className="site-shell-mark" path={route.path} />
            )
          }
        />
      ))}
    </nav>
  );
}
