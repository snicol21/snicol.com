import {
  menuLinkIsCurrent,
  siteContacts,
  siteCopyright,
  visibleFooterGroups,
  type SiteMenuItem,
  type SiteSection,
} from "../site-routes";

function isFooterLink(item: SiteMenuItem): item is Exclude<SiteMenuItem, { readonly kind: "sign-out" }> {
  return item.kind !== "sign-out";
}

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
          <ul className="site-footer-links">
            {groups.flatMap((group, groupIndex) =>
              group.items.filter(isFooterLink).map((item, itemIndex) => {
                const current = menuLinkIsCurrent(item, { activeSection, pathname });
                return (
                  <li key={item.id}>
                    {groupIndex > 0 && itemIndex === 0 ? <span aria-hidden="true" className="site-footer-sep" /> : null}
                    <a className="snicol-link" href={item.path} aria-current={current ? "page" : undefined}>
                      {item.label}
                    </a>
                  </li>
                );
              }),
            )}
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
