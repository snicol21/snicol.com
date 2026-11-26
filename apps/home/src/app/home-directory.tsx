import { CardDescription, CardTitle } from "@snicol/ui/components/ui/card";
import { visibleSiteMenuGroups, type PageHeaderPath, type SiteMenuItem } from "@snicol/ui/site-routes";
import { Image } from "@/components/site-image";
import { homePortraits } from "@/content/portraits";

type DirectoryPath = Exclude<PageHeaderPath, "/">;

type DirectoryLinkItem = Exclude<SiteMenuItem, { readonly kind: "sign-out" }>;

type DirectoryEntry = {
  readonly item: DirectoryLinkItem;
  readonly section: string;
};

const directoryArt = { width: 160, height: 160 } as const;

/**
 * Portfolio serves this file under its basePath. Home does not have a local copy,
 * so the image stays on that URL instead of going through the home optimizer.
 */
const directoryCartoons = {
  "/blog": "/spencer_blog_cartoon.webp",
  "/notes": "/spencer_notes_cartoon.webp",
  "/journal": "/spencer_journal_cartoon.webp",
  "/design": "/spencer_design_cartoon.webp",
  "/portfolio": "/portfolio/spencer_suit_cartoon.jpg",
  "/about": homePortraits.family.src,
  "/now": "/spencer_now_cartoon.webp",
  "/resume": "/spencer_resume_cartoon.webp",
  "/login": "/spencer_signin_cartoon.webp",
  "/admin": "/spencer_admin_cartoon.webp",
  "/cms": "/spencer_cms_cartoon.webp",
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

function directoryDescription(path: DirectoryPath): string | undefined {
  switch (path) {
    case "/blog":
      return "Posts by Spencer Nicol.";
    case "/notes":
      return "Private notes.";
    case "/journal":
      return "A private journal.";
    case "/portfolio":
      return "Six projects by Spencer Nicol at Mayo Clinic Platform, Health Catalyst, and snicol.com. Each page covers what the project is and what he did on it.";
    case "/design":
      return "The design catalog for @snicol/ui. Tokens, type scale, motion, component states, and accessibility notes for the components behind snicol.com.";
    case "/about":
      return "Spencer Nicol is a software engineer in Salt Lake City with more than a decade in healthcare software. Contact details, education, and volunteering.";
    case "/now":
      return "What Spencer Nicol is building now: snicol.com and its design system, @snicol/ui, plus Automated Insights, a research app at Mayo Clinic Platform.";
    case "/resume":
      return "Spencer Nicol's resume. Principal Platform Engineer in Salt Lake City, with roles at Mayo Clinic Platform, b.well Connected Health, and Health Catalyst.";
    case "/login":
      return "Sign in to snicol.com.";
    case "/admin":
      // TODO: Admin has no one-line description in page metadata or the menu.
      return undefined;
    case "/cms":
      // TODO: CMS has no one-line description in page metadata or the menu.
      return undefined;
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
      aria-describedby={description ? descriptionId : undefined}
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
          {description ? (
            <CardDescription className="directory-card-description" id={descriptionId}>
              {description}
            </CardDescription>
          ) : null}
        </span>
        <span className="directory-card-art">
          <Image
            alt=""
            className="directory-card-image"
            height={directoryArt.height}
            loading="lazy"
            sizes="(min-width: 1024px) 160px, 128px"
            src={cartoon.src}
            unoptimized={cartoon.path === "/portfolio"}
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
      if (!isDirectoryLink(item)) return [];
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
