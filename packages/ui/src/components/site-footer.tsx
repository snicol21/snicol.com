import {
  menuItemHref,
  menuLinkIsCurrent,
  siteContacts,
  siteCopyright,
  visibleFooterGroups,
  type SiteMenuItem,
  type SiteMenuLink,
  type SiteSection,
} from "../site-routes";

function isFooterLink(item: SiteMenuItem): item is SiteMenuLink {
  return item.kind !== "sign-out";
}

export function SiteFooter({
  activeSection,
  pathname,
}: {
  activeSection?: SiteSection;
  pathname?: string;
}) {
  const groups = visibleFooterGroups();

  return (
    <footer className="site-footer">
      <div className="site-frame">
        <nav aria-label="Footer" className="site-footer-groups">
          {groups.map((group) => {
            const headingId = `site-footer-${group.id}`;
            return (
              <div className="site-footer-group" data-footer-group={group.id} key={group.id}>
                <p className="site-footer-heading" id={headingId}>
                  {group.label}
                </p>
                <ul className="site-footer-links" aria-labelledby={headingId}>
                  {group.items.filter(isFooterLink).map((item) => {
                    const current = menuLinkIsCurrent(item, { activeSection, pathname });
                    return (
                      <li key={item.id}>
                        <a className="snicol-link" href={menuItemHref(item)} aria-current={current ? "page" : undefined}>
                          {item.label}
                          {item.kind === "external" ? <span aria-hidden="true">↗</span> : null}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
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
