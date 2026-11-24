import { siteContacts, siteCopyright, siteFooterRoutes, type SiteSection } from "../site-routes";

function footerCurrent(id: string, path: string, activeSection: SiteSection | undefined, pathname: string | undefined) {
  if (id === "home" || id === "work" || id === "blog" || id === "design") return id === activeSection;
  return pathname === path;
}

export function SiteFooter({
  activeSection,
  pathname,
}: {
  activeSection?: SiteSection;
  pathname?: string;
}) {
  return (
    <footer className="site-footer">
      <div className="site-frame">
        <nav aria-label="Footer">
          <ul className="site-footer-links">
            {siteFooterRoutes.map((route) => {
              const current = footerCurrent(route.id, route.path, activeSection, pathname);
              return (
                <li key={route.id}>
                  <a className="snicol-link" href={route.path} aria-current={current ? "page" : undefined}>
                    {route.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        <ul className="site-footer-contact">
          {siteContacts.map((contact) => (
            <li key={contact.id}>
              <a className="snicol-link" href={contact.href}>
                {contact.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="site-footer-copy">{siteCopyright}</p>
      </div>
    </footer>
  );
}
