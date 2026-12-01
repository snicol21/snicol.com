import { CardDescription, CardTitle } from "@snicol/ui/components/ui/card";
import { visibleSiteMenuGroups, type PageHeaderPath, type SiteMenuItem } from "@snicol/ui/site-routes";
import { Image } from "@/components/site-image";

type DirectoryPath = Exclude<PageHeaderPath, "/" | "/cli">;

type DirectoryLinkItem = Exclude<SiteMenuItem, { readonly kind: "sign-out" }>;

type DirectoryEntry = {
  readonly item: DirectoryLinkItem;
  readonly section: string;
};

const directoryArt = { width: 160, height: 160 } as const;

const directoryCartoons = {
  "/blog": "/spencer_blog_cartoon_v4.webp",
  "/notes": "/spencer_notes_cartoon_v4.webp",
  "/journal": "/spencer_journal_cartoon_v4.webp",
  "/design": "/spencer_design_cartoon_v4.webp",
  "/portfolio": "/spencer_portfolio_cartoon_v4.webp",
  "/about": "/spencer_about_cartoon_v4.webp",
  "/now": "/spencer_now_cartoon_v4.webp",
  "/resume": "/spencer_resume_cartoon_v4.webp",
  "/login": "/spencer_signin_cartoon_v4.webp",
  "/admin": "/spencer_admin_cartoon_v4.webp",
  "/cms": "/spencer_cms_cartoon_v4.webp",
} satisfies Record<DirectoryPath, string>;

function isDirectoryPath(path: string): path is DirectoryPath {
  return Object.hasOwn(directoryCartoons, path);
}

function directoryCartoon(path: string): { readonly path: DirectoryPath; readonly src: string } {
  if (!isDirectoryPath(path)) {
    throw new Error(`No directory cartoon for ${path}`);
  }
  return { path, src: directoryCartoons[path] };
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
  const cartoon = directoryCartoon(item.path);
  const description = directoryDescription(cartoon.path);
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
          <Image
            alt=""
            className="directory-card-image"
            height={directoryArt.height}
            loading="lazy"
            sizes="(min-width: 1024px) 160px, (min-width: 500px) 128px, 96px"
            src={cartoon.src}
            width={directoryArt.width}
          />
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
