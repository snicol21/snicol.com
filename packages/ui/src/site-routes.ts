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
  { id: "cli", label: "CLI", path: "/cli" },
  { id: "about", label: "About", path: "/about" },
  { id: "now", label: "Now", path: "/now" },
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

type MenuSignOut = {
  readonly kind: "sign-out";
  readonly label: "Sign out";
  readonly action: "/logout";
};

type PublicMenuGroup = {
  readonly id: "writing" | "work" | "about";
  readonly label: "Writing" | "Work" | "About me";
  readonly items: readonly (MenuSectionLink | MenuPageLink)[];
};

type AccountMenuGroup = {
  readonly id: "account";
  readonly label: "Account";
  readonly items: readonly (SignedInPageLink | SignedOutPageLink | MenuSignOut)[];
};

type CmsMenuGroup = {
  readonly id: "cms";
  readonly label: "CMS";
  readonly items: readonly SignedInPageLink[];
};

export type SiteMenuGroup = PublicMenuGroup | AccountMenuGroup | CmsMenuGroup;
export type SiteMenuItem = MenuSectionLink | MenuPageLink | MenuSignOut;

/** One menu for every app. Private rows stay out until the session is known. */
const publicMenuGroups = [
  {
    id: "writing",
    label: "Writing",
    items: [
      { kind: "section", id: "blog", label: "Blog", path: "/blog" },
      { kind: "page", audience: "signed-in", id: "notes", label: "Notes", path: "/notes" },
      { kind: "page", audience: "signed-in", id: "journal", label: "Journal", path: "/journal" },
    ],
  },
  {
    id: "work",
    label: "Work",
    items: [
      { kind: "section", id: "work", label: "Portfolio", path: "/portfolio" },
      { kind: "section", id: "design", label: "Design", path: "/design" },
      { kind: "page", audience: "public", id: "cli", label: "CLI", path: "/cli" },
    ],
  },
  {
    id: "about",
    label: "About me",
    items: [
      { kind: "page", audience: "public", id: "about", label: "About", path: "/about" },
      { kind: "page", audience: "public", id: "now", label: "Now", path: "/now" },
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
      { kind: "page", audience: "signed-in", id: "admin", label: "Admin", path: "/admin" },
      { kind: "sign-out", label: "Sign out", action: "/logout" },
    ],
  },
  {
    id: "cms",
    label: "CMS",
    items: [{ kind: "page", audience: "signed-in", id: "cms", label: "CMS", path: "/cms" }],
  },
] as const satisfies readonly (AccountMenuGroup | CmsMenuGroup)[];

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

/** Menu groups for the Home directory. Home and Sign out stay out. */
export function visibleDirectoryGroups(signedIn: boolean): readonly VisibleMenuGroup[] {
  return visibleGroupsWithout(signedIn, (item) => omitsHome(item) || omitsSignOut(item));
}

/** Menu groups for the footer. Sign out stays in the menu. */
export function visibleFooterGroups(signedIn: boolean): readonly VisibleMenuGroup[] {
  return visibleGroupsWithout(signedIn, omitsSignOut);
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
  | "/notes"
  | "/journal"
  | "/portfolio"
  | "/design"
  | "/cli"
  | "/about"
  | "/now"
  | "/resume"
  | "/login"
  | "/admin"
  | "/cms";

/** Pink header label. It names the route's group, and it is not the page title. */
export function pageHeaderLabel(path: PageHeaderPath): string {
  switch (path) {
    case "/":
      return "Spencer Nicol";
    case "/blog":
    case "/notes":
    case "/journal":
      return "Writing";
    case "/portfolio":
    case "/design":
    case "/cli":
      return "Work";
    case "/about":
    case "/now":
    case "/resume":
      return "About me";
    case "/login":
    case "/admin":
      return "Account";
    case "/cms":
      return "CMS";
    default: {
      const missing: never = path;
      return missing;
    }
  }
}

export function menuLinkIsCurrent(
  item: MenuSectionLink | MenuPageLink,
  input: { readonly activeSection?: SiteSection; readonly pathname?: string },
): boolean {
  if (item.kind === "section") return item.id === input.activeSection;
  if (input.pathname === undefined) return false;
  return pathMatches(item.path, input.pathname);
}
