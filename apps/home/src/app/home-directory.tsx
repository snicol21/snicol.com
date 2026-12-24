import { MenuArt } from "@snicol/ui/components/page-marks";
import {
  menuItemArtPath,
  menuItemHref,
  visibleSiteMenuGroups,
  type SiteMenuItem,
  type SiteMenuLink,
} from "@snicol/ui/site-routes";

type DirectoryGroup = {
  readonly id: string;
  readonly label: string;
  readonly items: readonly SiteMenuLink[];
};

function isDirectoryLink(item: SiteMenuItem): item is SiteMenuLink {
  return item.kind !== "sign-out";
}

function directoryGroups(): DirectoryGroup[] {
  return visibleSiteMenuGroups(false).flatMap((group) => {
    if (group.id === "account" || group.id === "cms" || group.id === "sign-out") return [];
    const items = group.items.filter((item): item is SiteMenuLink => {
      if (!isDirectoryLink(item)) return false;
      if (item.kind === "section" && item.id === "home") return false;
      return true;
    });
    if (items.length === 0) return [];
    const label = group.id === "work" ? "Work & Apps" : group.id === "about" ? "About" : group.label;
    return [{ id: group.id, label, items }];
  });
}

function DirectoryLink({ item }: { readonly item: SiteMenuLink }) {
  const href = menuItemHref(item);
  const external = item.kind === "external";
  return (
    <a className="directory-link" href={href}>
      <MenuArt path={menuItemArtPath(item)} />
      <span className="directory-link-label">{item.label}</span>
      {external ? (
        <span aria-hidden="true" className="directory-link-external">
          ↗
        </span>
      ) : null}
    </a>
  );
}

export function HomeDirectory() {
  return (
    <div className="directory">
      {directoryGroups().map((group) => {
        const headingId = `home-directory-${group.id}`;
        return (
          <section
            key={group.id}
            aria-labelledby={headingId}
            className="directory-tile rounded-xl border border-border bg-card text-card-foreground shadow-sm"
          >
            <h2 className="section-label" id={headingId}>
              {group.label}
            </h2>
            <ul>
              {group.items.map((item) => (
                <li key={item.id}>
                  <DirectoryLink item={item} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
