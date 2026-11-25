import {
  menuLinkIsCurrent,
  siteContacts,
  siteCopyright,
  visibleFooterGroups,
  type SiteSection,
} from "../site-routes";

export function SiteFooter({
  activeSection,
  pathname,
  signedIn = false,
}: {
  activeSection?: SiteSection;
  pathname?: string;
  signedIn?: boolean;
}) {
  const groups = visibleFooterGroups(signedIn);

  return (
    <footer className="site-footer">
      <div className="site-frame">
        <nav aria-label="Footer">
          <div className="site-footer-groups">
            {groups.map((group) => {
              const headingId = `site-footer-${group.id}`;
              return (
                <div key={group.id} className="site-footer-group" role="group" aria-labelledby={headingId}>
                  <p className="site-footer-heading" id={headingId}>
                    {group.label}
                  </p>
                  <ul>
                    {group.items.map((item) => {
                      if (item.kind === "sign-out") return null;
                      const current = menuLinkIsCurrent(item, { activeSection, pathname });
                      return (
                        <li key={item.id}>
                          <a className="snicol-link" href={item.path} aria-current={current ? "page" : undefined}>
                            {item.label}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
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
