import { DirectoryArt } from "@snicol/ui/components/page-marks";
import { CardDescription, CardTitle } from "@snicol/ui/components/ui/card";
import { visibleSiteMenuGroups, type PageHeaderPath, type SiteMenuItem } from "@snicol/ui/site-routes";

type DirectoryPath = Exclude<PageHeaderPath, "/" | "/cli">;

type DirectoryLinkItem = Exclude<SiteMenuItem, { readonly kind: "sign-out" }>;

type DirectoryEntry = {
  readonly item: DirectoryLinkItem;
  readonly section: string;
};

const directoryPaths = [
  "/blog",
  "/notes",
  "/journal",
  "/design",
  "/portfolio",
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

function directoryDescription(path: DirectoryPath): string {
  switch (path) {
    case "/blog":
      return "Spencer's blog posts.";
    case "/notes":
      return "Spencer keeps private notes here, with pins and tags.";
    case "/journal":
      return "Spencer's private journal is grouped by date.";
    case "/portfolio":
      return "Six project pages cover Spencer's work at Mayo Clinic Platform, Health Catalyst, and snicol.com.";
    case "/design":
      return "The @snicol/ui catalog shows the tokens and components behind snicol.com.";
    case "/about":
      return "Spencer is a software engineer in Salt Lake City with more than a decade in healthcare software.";
    case "/now":
      return "Spencer is building snicol.com, its design system, and a research app at Mayo Clinic Platform.";
    case "/resume":
      return "Spencer's resume, with roles at Mayo Clinic Platform, b.well Connected Health, and Health Catalyst.";
    case "/login":
      return "Sign in to snicol.com.";
    case "/admin":
      return "Signed-in links to Notes, Journal, and the CMS.";
    case "/cms":
      return "Edit blog posts in Payload.";
    default: {
      const missing: never = path;
      return missing;
    }
  }
}

function directorySection(group: { readonly id: string; readonly label: string }): string {
  return group.id === "cms" ? "Account" : group.label;
}

function isDirectoryLink(item: SiteMenuItem): item is DirectoryLinkItem {
  return item.kind !== "sign-out";
}

function DirectoryCard({ item, section }: DirectoryEntry) {
  if (!isDirectoryPath(item.path)) throw new Error(`No directory mark for ${item.path}`);
  const description = directoryDescription(item.path);
  const titleId = `home-directory-${item.id}-title`;
  const descriptionId = `home-directory-${item.id}-description`;

  return (
    <a
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      className="directory-card snicol-lift"
      href={item.path}
    >
      <span className="directory-card-frame rounded-xl border border-border bg-card text-card-foreground shadow-sm">
        <span className="directory-card-copy">
          <CardTitle className="directory-card-title" id={titleId}>
            {item.label}
          </CardTitle>
          <p className="directory-card-kicker">{section}</p>
          <CardDescription className="directory-card-description" id={descriptionId}>
            {description}
          </CardDescription>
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
      return [{ item, section: directorySection(group) }];
    }),
  );

  return (
    <ul className="directory">
      {entries.map((entry) => (
        <li key={entry.item.id}>
          <DirectoryCard item={entry.item} section={entry.section} />
        </li>
      ))}
    </ul>
  );
}
