const routeLabels = {
  home: "Home",
  work: "Portfolio",
  blog: "Blog",
  design: "Design",
} as const;

export const siteRoutes = [
  { id: "home", label: routeLabels.home, path: "/" },
  { id: "work", label: routeLabels.work, path: "/portfolio" },
  { id: "blog", label: routeLabels.blog, path: "/blog" },
  { id: "design", label: routeLabels.design, path: "/design" },
] as const satisfies ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly path: string;
}>;

/** Root-absolute paths. Plain anchors keep Next basePath from prefixing them. */
export const siteMenuRoutes = [
  ...siteRoutes,
  { id: "til", label: "Today I Learned", path: "/til" },
  { id: "cli", label: "CLI", path: "/cli" },
  { id: "about", label: "About", path: "/about" },
  { id: "now", label: "Now", path: "/now" },
  { id: "uses", label: "Uses", path: "/uses" },
  { id: "resume", label: "Resume", path: "/resume" },
] as const satisfies ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly path: string;
}>;

export const signInRoute = { id: "sign-in", label: "Sign in", path: "/login" } as const;

export const siteContacts = [
  { id: "email", label: "spencer.nicol@gmail.com", href: "mailto:spencer.nicol@gmail.com" },
  { id: "linkedin", label: "linkedin.com/in/snicol21", href: "https://www.linkedin.com/in/snicol21" },
  { id: "github", label: "github.com/snicol21", href: "https://github.com/snicol21" },
] as const;

export const siteCopyright = "© 2026 Spencer Nicol";

export type SiteRoute = (typeof siteRoutes)[number];
export type SiteSection = SiteRoute["id"];

export function siteRouteLabel(id: SiteSection): (typeof routeLabels)[SiteSection] {
  return routeLabels[id];
}

type MenuSectionLink = {
  readonly kind: "section";
  readonly id: SiteSection;
  readonly label: string;
  readonly path: string;
};

type PublicPageLink = {
  readonly kind: "page";
  readonly audience: "public";
  readonly id: string;
  readonly label: string;
  readonly path: string;
};

type SignedInPageLink = {
  readonly kind: "page";
  readonly audience: "signed-in";
  readonly id: string;
  readonly label: string;
  readonly path: string;
};

type SignedOutPageLink = {
  readonly kind: "page";
  readonly audience: "signed-out";
  readonly id: string;
  readonly label: string;
  readonly path: string;
};

type MenuPageLink = PublicPageLink | SignedInPageLink | SignedOutPageLink;

type ExternalPageLink = {
  readonly kind: "external";
  readonly audience: "public";
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly description: string;
};

type MenuSignOut = {
  readonly kind: "sign-out";
  readonly label: "Sign out";
  readonly action: "/logout";
};

type PublicMenuGroup = {
  readonly id: "writing" | "work" | "about";
  readonly label: "Writing" | "Work & Apps" | "About";
  readonly items: readonly (MenuSectionLink | MenuPageLink | ExternalPageLink)[];
};

type AccountMenuGroup = {
  readonly id: "account";
  readonly label: "Account";
  readonly items: readonly (SignedInPageLink | SignedOutPageLink | MenuSignOut)[];
};

export type SiteMenuGroup = PublicMenuGroup | AccountMenuGroup;
export type SiteMenuItem = MenuSectionLink | MenuPageLink | ExternalPageLink | MenuSignOut;
export type SiteMenuLink = Exclude<SiteMenuItem, MenuSignOut>;

/** One menu for every app. Private rows stay out until the session is known. */
const publicMenuGroups = [
  {
    id: "writing",
    label: "Writing",
    items: [
      { kind: "section", id: "blog", label: "Blog", path: "/blog" },
      { kind: "page", audience: "public", id: "til", label: "Today I Learned", path: "/til" },
    ],
  },
  {
    id: "work",
    label: "Work & Apps",
    items: [
      { kind: "section", id: "work", label: "Portfolio", path: "/portfolio" },
      { kind: "section", id: "design", label: "Design", path: "/design" },
      { kind: "page", audience: "public", id: "cli", label: "CLI", path: "/cli" },
      {
        kind: "external",
        audience: "public",
        id: "kindoo",
        label: "Kindoo",
        href: "https://kindoo.snicol.com",
        description: "Family routines and chores app.",
      },
      {
        kind: "external",
        audience: "public",
        id: "family-story",
        label: "Family Story",
        href: "https://family.snicol.com",
        description: "Interactive family history presentation.",
      },
      {
        kind: "external",
        audience: "public",
        id: "leisel-rose",
        label: "Leisel Rose",
        href: "https://leiselrose.com",
        description: "Nail art studio app and Lookbook.",
      },
    ],
  },
  {
    id: "about",
    label: "About",
    items: [
      { kind: "page", audience: "public", id: "about", label: "About", path: "/about" },
      { kind: "page", audience: "public", id: "now", label: "Now", path: "/now" },
      { kind: "page", audience: "public", id: "uses", label: "Uses", path: "/uses" },
      { kind: "page", audience: "public", id: "resume", label: "Resume", path: "/resume" },
    ],
  },
] as const satisfies readonly PublicMenuGroup[];

const signedInMenuGroups = [
  {
    id: "account",
    label: "Account",
    items: [
      { kind: "page", audience: "signed-out", id: "login", label: "Sign in", path: "/login" },
      { kind: "page", audience: "signed-in", id: "notes", label: "Notes", path: "/notes" },
      { kind: "page", audience: "signed-in", id: "journal", label: "Journal", path: "/journal" },
      { kind: "page", audience: "signed-in", id: "admin", label: "Admin", path: "/admin" },
      { kind: "page", audience: "signed-in", id: "security", label: "Security", path: "/account/security" },
      { kind: "page", audience: "signed-in", id: "cms", label: "CMS", path: "/cms" },
      { kind: "sign-out", label: "Sign out", action: "/logout" },
    ],
  },
] as const satisfies readonly AccountMenuGroup[];

export const siteMenuGroups = [...publicMenuGroups, ...signedInMenuGroups] as const;

export type VisibleMenuGroup = {
  readonly id: (typeof siteMenuGroups)[number]["id"];
  readonly label: (typeof siteMenuGroups)[number]["label"];
  readonly items: readonly SiteMenuItem[];
};

function itemVisible(item: SiteMenuItem, signedIn: boolean): boolean {
  switch (item.kind) {
    case "section":
      return true;
    case "page": {
      const audience = item.audience;
      switch (audience) {
        case "public":
          return true;
        case "signed-in":
          return signedIn;
        case "signed-out":
          return !signedIn;
        default: {
          const unreachable: never = audience;
          return unreachable;
        }
      }
    }
    case "external":
      return item.audience === "public";
    case "sign-out":
      return signedIn;
    default: {
      const unreachable: never = item;
      return unreachable;
    }
  }
}

export function visibleSiteMenuGroups(signedIn: boolean): readonly VisibleMenuGroup[] {
  const groups: VisibleMenuGroup[] = [];
  for (const group of siteMenuGroups) {
    const items = group.items.filter((item) => itemVisible(item, signedIn));
    if (items.length === 0) continue;
    groups.push({ id: group.id, label: group.label, items });
  }
  return groups;
}

function visibleGroupsWithout(
  signedIn: boolean,
  omit: (item: SiteMenuItem) => boolean,
): readonly VisibleMenuGroup[] {
  const groups: VisibleMenuGroup[] = [];
  for (const group of visibleSiteMenuGroups(signedIn)) {
    const items = group.items.filter((item) => !omit(item));
    if (items.length === 0) continue;
    groups.push({ id: group.id, label: group.label, items });
  }
  return groups;
}

function omitsHome(item: SiteMenuItem): boolean {
  return item.kind === "section" && item.id === "home";
}

function omitsSignOut(item: SiteMenuItem): boolean {
  return item.kind === "sign-out";
}

function omitsSecurity(item: SiteMenuItem): boolean {
  return item.kind === "page" && item.id === "security";
}

function omitsPrivateFooterItem(item: SiteMenuItem): boolean {
  if (item.kind === "sign-out") return true;
  if (item.kind === "external") return item.audience !== "public";
  return item.kind === "page" && item.audience !== "public";
}

/** Destination for a menu, footer, or directory link. External rows use an absolute URL. */
export function menuItemHref(item: SiteMenuLink): string {
  return item.kind === "external" ? item.href : item.path;
}

/** Path used to pick directory and menu art. External rows use `/{id}`. */
export function menuItemArtPath(item: SiteMenuLink): string {
  return item.kind === "external" ? `/${item.id}` : item.path;
}

/** Eyebrow, title, and description for a directory card. */
export function directoryListing(item: SiteMenuLink): {
  readonly label: string;
  readonly subtitle: string;
  readonly description?: string;
} {
  if (item.kind === "external") {
    return { label: "Work & Apps", subtitle: item.label, description: item.description };
  }
  if (!isPageHeaderPath(item.path) || item.path === "/") {
    return { label: item.label, subtitle: item.label };
  }
  return pageListing(item.path);
}

/** Menu groups for the Home directory. Home and Sign out stay out. */
export function visibleDirectoryGroups(signedIn: boolean): readonly VisibleMenuGroup[] {
  return visibleGroupsWithout(signedIn, (item) => omitsHome(item) || omitsSignOut(item) || omitsSecurity(item));
}

const footerHomeItem = { kind: "section", id: "home", label: "Home", path: "/" } as const satisfies MenuSectionLink;

/** Public links for the footer. Private and account links stay in the menu. */
export function visibleFooterGroups(): readonly VisibleMenuGroup[] {
  return visibleGroupsWithout(false, omitsPrivateFooterItem).map((group) => {
    if (group.id !== "about") return group;
    return { ...group, items: [footerHomeItem, ...group.items] };
  });
}

function pathMatches(path: string, pathname: string): boolean {
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * Section links follow `activeSection`, because Portfolio and Design report `/` inside their own app.
 * Page links follow the pathname, so `/administrator` does not mark Admin.
 */
export type PageHeaderPath =
  | "/"
  | "/blog"
  | "/til"
  | "/notes"
  | "/journal"
  | "/portfolio"
  | "/design"
  | "/cli"
  | "/about"
  | "/now"
  | "/uses"
  | "/resume"
  | "/login"
  | "/admin"
  | "/account/security"
  | "/cms";

/** Pink header label. It is not the page title. The CMS eyebrow is Editor; its crumb stays CMS. */
export function pageHeaderLabel(path: PageHeaderPath): string {
  switch (path) {
    case "/":
      return "Spencer Nicol";
    case "/blog":
    case "/til":
    case "/notes":
    case "/journal":
      return "Writing";
    case "/portfolio":
    case "/design":
    case "/cli":
      return "Work";
    case "/about":
    case "/now":
    case "/uses":
    case "/resume":
      return "About me";
    case "/login":
    case "/admin":
    case "/account/security":
      return "Account";
    case "/cms":
      return "Editor";
    default: {
      const missing: never = path;
      return missing;
    }
  }
}

/** Crumb names. Home's page label stays "Spencer Nicol"; its crumb is "Home". */
const routeCrumbLabels = {
  "/": "Home",
  "/blog": "Blog",
  "/til": "Today I Learned",
  "/notes": "Notes",
  "/journal": "Journal",
  "/portfolio": "Portfolio",
  "/design": "Design",
  "/cli": "CLI",
  "/about": "About",
  "/now": "Now",
  "/uses": "Uses",
  "/resume": "Resume",
  "/login": "Sign in",
  "/admin": "Admin",
  "/account/security": "Security",
  "/cms": "CMS",
} as const satisfies Record<PageHeaderPath, string>;

/**
 * The h1 on that path. Home's h1 is the intro sentence, so "/" returns the crumb "Home".
 * Every other path uses this string as its h1.
 */
export function pageHeading(path: PageHeaderPath): string {
  return routeCrumbLabels[path];
}

/** Short home-card sentence. */
const pageCardDescriptions: Partial<Record<Exclude<PageHeaderPath, "/">, string>> = {
  "/blog": "Longer articles on software and engineering.",
  "/til": "Short notes, links, and things I just learned.",
  "/notes": "My private notes, with pins and tags.",
  "/journal": "My private journal, grouped by date.",
  "/portfolio": "Eight projects, from Mayo Clinic to Leisel Rose.",
  "/design": "The tokens and components behind this site.",
  "/cli": "My terminal command for posts, notes, and journal.",
  "/about": "Who I am, where I live, how to reach me.",
  "/now": "What I'm building and focused on right now.",
  "/uses": "The software, stack, and workflow behind this site.",
  "/resume": "Roles at Mayo Clinic, b.well, and Health Catalyst.",
  "/login": "Sign in to see notes, journal, and the CMS.",
  "/admin": "People, section access, and sessions.",
  "/account/security": "Passkeys, authenticator backup, and sessions.",
  "/cms": "Write posts, notes, and journal entries.",
};

/** Eyebrow, h1, and optional short description for a listed page. Home is not a listed destination. */
export function pageListing(path: Exclude<PageHeaderPath, "/">): {
  readonly label: string;
  readonly subtitle: string;
  readonly description?: string;
} {
  const description = pageCardDescriptions[path];
  const listing = { label: pageHeaderLabel(path), subtitle: pageHeading(path) };
  if (description === undefined) return listing;
  return { ...listing, description };
}

export function isPageHeaderPath(path: string): path is PageHeaderPath {
  switch (path) {
    case "/":
    case "/blog":
    case "/til":
    case "/notes":
    case "/journal":
    case "/portfolio":
    case "/design":
    case "/cli":
    case "/about":
    case "/now":
    case "/uses":
    case "/resume":
    case "/login":
    case "/admin":
    case "/account/security":
    case "/cms":
      return true;
    default:
      return false;
  }
}

export type TrailCrumb = {
  readonly href?: string;
  readonly label: string;
};

type AncestorRouteCrumb = {
  readonly href: PageHeaderPath;
  readonly label: (typeof routeCrumbLabels)[PageHeaderPath];
};

type CurrentRouteCrumb = {
  readonly label: (typeof routeCrumbLabels)[PageHeaderPath];
};

export function routeCrumb(path: PageHeaderPath, role: "ancestor"): AncestorRouteCrumb;
export function routeCrumb(path: PageHeaderPath, role: "current"): CurrentRouteCrumb;
export function routeCrumb(
  path: PageHeaderPath,
  role: "ancestor" | "current",
): AncestorRouteCrumb | CurrentRouteCrumb {
  const label = routeCrumbLabels[path];
  if (role === "current") return { label };
  return { href: path, label };
}

/** The trail always starts with Home. Ancestors sit between Home and the current crumb. */
export function crumbTrail(
  current: TrailCrumb,
  ancestors: readonly TrailCrumb[] = [],
): readonly [TrailCrumb, ...TrailCrumb[]] {
  return [routeCrumb("/", "ancestor"), ...ancestors, current];
}

const skippedParentSegments = new Set<string>(["catalog", "collections", "account"]);

/**
 * Parent of a public pathname. Drop the last segment, then drop segments that are not pages
 * (`catalog`, `collections`) until a real route or `/` remains.
 */
export function parentPath(pathname: string): string {
  const raw = pathname.split("?")[0]?.split("#")[0] ?? "/";
  const trimmed = raw.length > 1 && raw.endsWith("/") ? raw.slice(0, -1) : raw;
  if (trimmed === "" || trimmed === "/") return "/";
  const segments = trimmed.split("/").filter((segment) => segment.length > 0);
  segments.pop();
  while (segments.length > 0) {
    const last = segments[segments.length - 1];
    if (last === undefined || !skippedParentSegments.has(last)) break;
    segments.pop();
  }
  if (segments.length === 0) return "/";
  return `/${segments.join("/")}`;
}

const inAppDepthKey = "snicolDepth";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function readInAppDepth(state: unknown): number | null {
  if (!isRecord(state)) return null;
  const depth = state[inAppDepthKey];
  if (typeof depth !== "number" || !Number.isFinite(depth) || depth < 0) return null;
  return depth;
}

export function stateWithDepth(state: unknown, depth: number): Record<string, unknown> {
  const base = isRecord(state) ? { ...state } : {};
  return { ...base, [inAppDepthKey]: depth };
}

/** A same-origin referrer means one real back exists before any in-app push. */
export function initialInAppDepth(input: {
  readonly referrerOrigin: string | null;
  readonly origin: string;
  readonly historyLength: number;
}): number {
  if (input.historyLength > 1 && input.referrerOrigin !== null && input.referrerOrigin === input.origin) return 1;
  return 0;
}

export type BackNavigation =
  | { readonly kind: "absent" }
  | {
      readonly kind: "available";
      readonly canGoBack: boolean;
      readonly previousOrigin: string | null;
      /** Negative steps to a different path on this origin. Null when a traverse would stay here or leave the origin. */
      readonly delta: number | null;
    };

function entryUrl(entry: unknown): URL | null {
  if (!isRecord(entry) || typeof entry.url !== "string" || entry.url.length === 0) return null;
  try {
    return new URL(entry.url);
  } catch {
    return null;
  }
}

function sameDocumentUrl(left: URL, right: URL): boolean {
  return left.origin === right.origin && left.pathname === right.pathname && left.search === right.search;
}

/**
 * Steps back to the nearest entry on this origin whose path and search differ.
 * Hash-only entries and duplicate URLs are skipped. A cross-origin entry stops the walk.
 */
function historyDelta(listed: readonly unknown[], index: number, current: URL): number | null {
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const url = entryUrl(listed[cursor]);
    if (!url || url.origin !== current.origin) return null;
    if (!sameDocumentUrl(url, current)) return cursor - index;
  }
  return null;
}

/** Navigation API snapshot. Absent where the browser has no navigation.entries. */
export function navigationBack(value: unknown): BackNavigation {
  if (!isRecord(value) || typeof value.canGoBack !== "boolean" || typeof value.entries !== "function") {
    return { kind: "absent" };
  }
  const listed: unknown = value.entries();
  if (!Array.isArray(listed)) return { kind: "absent" };
  const current = value.currentEntry;
  const index = isRecord(current) && typeof current.index === "number" ? current.index : -1;
  const previous: unknown = index > 0 ? listed[index - 1] : undefined;
  const previousUrl = entryUrl(previous);
  const currentUrl = entryUrl(current) ?? entryUrl(listed[index]);
  const delta =
    value.canGoBack && index > 0 && currentUrl && previousUrl?.origin === currentUrl.origin
      ? historyDelta(listed, index, currentUrl)
      : null;
  return { kind: "available", canGoBack: value.canGoBack, previousOrigin: previousUrl?.origin ?? null, delta };
}

export type InAppHistory = {
  readonly inAppDepth: number;
  readonly navigation: BackNavigation;
  readonly origin: string;
};

export type BackTarget =
  | { readonly kind: "history"; readonly delta: number }
  | { readonly kind: "path"; readonly href: string };

function chosenDelta(navigation: BackNavigation, origin: string): number | null {
  if (navigation.kind !== "available") return null;
  if (!navigation.canGoBack || navigation.previousOrigin !== origin) return null;
  if (navigation.delta === null || navigation.delta >= 0) return null;
  return navigation.delta;
}

/**
 * history.go(delta) when a prior entry is in this app on this origin and is a different path.
 * The Navigation API wins where it exists. Otherwise the depth in history.state does,
 * and that depth drops again after a pop back to the first entry.
 */
export function backTarget(input: { readonly pathname: string; readonly history: InAppHistory }): BackTarget {
  const history = input.history;
  if (history.navigation.kind === "available") {
    const delta = chosenDelta(history.navigation, history.origin);
    if (delta !== null) return { kind: "history", delta };
    return { kind: "path", href: parentPath(input.pathname) };
  }
  if (history.inAppDepth > 0) return { kind: "history", delta: -1 };
  return { kind: "path", href: parentPath(input.pathname) };
}

/** Portfolio and Design omit basePath from usePathname, so `/` there is not Home. */
export function appPathname(basePath: "/portfolio" | "/design", pathname: string): string {
  if (pathname === "/" || pathname === "") return basePath;
  const suffix = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${basePath}${suffix}`;
}

function pathnameDepth(pathname: string): number {
  const raw = pathname.split("?")[0]?.split("#")[0] ?? "";
  const trimmed = raw.length > 1 && raw.endsWith("/") ? raw.slice(0, -1) : raw;
  if (trimmed === "" || trimmed === "/") return 0;
  return trimmed.split("/").filter((segment) => segment.length > 0).length;
}

/** Header back is only for detail pages (depth >= 2). Indexes and Home stay without it. */
export function showsBackControl(pathname: string | undefined): pathname is string {
  return typeof pathname === "string" && pathnameDepth(pathname) >= 2;
}

/** Accessible name for the header back link, using the true parent route. */
export function backControlAriaLabel(pathname: string): string {
  const parent = parentPath(pathname);
  if (isPageHeaderPath(parent)) return `Back to ${routeCrumbLabels[parent]}`;
  const segment = parent.split("/").filter((part) => part.length > 0).at(-1);
  if (!segment) return "Back to Home";
  const label = segment
    .split("-")
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return `Back to ${label}`;
}

/** The standalone corner button follows the top bar Back control, except in the CMS, which has its own chrome. */
export function showsStandaloneBack(pathname: string | undefined): pathname is string {
  return showsBackControl(pathname) && pathname !== "/cms" && !pathname.startsWith("/cms/");
}

export function menuLinkIsCurrent(
  item: SiteMenuLink,
  input: { readonly activeSection?: SiteSection; readonly pathname?: string },
): boolean {
  if (item.kind === "section") return item.id === input.activeSection;
  if (item.kind === "external") return false;
  if (input.pathname === undefined) return false;
  return pathMatches(item.path, input.pathname);
}
