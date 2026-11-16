import { siteRoutes, type SiteSection } from "../site-routes";

function SiteNavLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <a
      href={href}
      className="site-shell-route snicol-bar"
      data-active={active ? "true" : undefined}
      aria-current={active ? "page" : undefined}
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
