import { DirectoryArt } from "@snicol/ui/components/page-marks";
import { CardTitle } from "@snicol/ui/components/ui/card";
import {
  pageListing,
  visibleSiteMenuGroups,
  type PageHeaderPath,
  type SiteMenuItem,
} from "@snicol/ui/site-routes";

type DirectoryPath = Exclude<PageHeaderPath, "/">;

type DirectoryLinkItem = Exclude<SiteMenuItem, { readonly kind: "sign-out" }>;

type DirectoryEntry = {
  readonly item: DirectoryLinkItem;
};

const directoryPaths = [
  "/blog",
  "/notes",
  "/journal",
  "/design",
  "/portfolio",
  "/cli",
  "/about",
  "/now",
  "/resume",
  "/login",
  "/admin",
  "/cms",
] as const satisfies readonly DirectoryPath[];

function isDirectoryPath(path: string): path is DirectoryPath {
  return (directoryPaths as readonly string[]).includes(path);
}

function isDirectoryLink(item: SiteMenuItem): item is DirectoryLinkItem {
  return item.kind !== "sign-out";
}

function DirectoryCard({ item }: DirectoryEntry) {
  if (!isDirectoryPath(item.path)) throw new Error(`No directory mark for ${item.path}`);
  const listing = pageListing(item.path);
  const titleId = `home-directory-${item.id}-title`;
  const descriptionId = `home-directory-${item.id}-description`;
  const description = listing.description;

  return (
    <a
      aria-describedby={description === undefined ? undefined : descriptionId}
      aria-labelledby={titleId}
      className="directory-card snicol-lift"
      href={item.path}
    >
      <span className="directory-card-frame rounded-xl border border-border bg-card text-card-foreground shadow-sm">
        <span className="directory-card-copy">
          <CardTitle className="directory-card-title" id={titleId}>
            {listing.subtitle}
          </CardTitle>
          <p className="directory-card-kicker">{listing.label}</p>
          {description === undefined ? null : (
            <p className="directory-card-description" id={descriptionId}>
              {description}
            </p>
          )}
        </span>
        <span className="directory-card-art">
          <span className="directory-card-mark">
            <DirectoryArt path={item.path} />
          </span>
        </span>
      </span>
    </a>
  );
}

export function HomeDirectory({ signedIn }: { readonly signedIn: boolean }) {
  const entries = visibleSiteMenuGroups(signedIn).flatMap((group) =>
    group.items.flatMap((item) => {
      if (!isDirectoryLink(item) || !isDirectoryPath(item.path)) return [];
      return [{ item }];
    }),
  );

  return (
    <ul className="directory">
      {entries.map((entry) => (
        <li key={entry.item.id}>
          <DirectoryCard item={entry.item} />
        </li>
      ))}
    </ul>
  );
}
