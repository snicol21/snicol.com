import { siteMenuGroups, siteMenuRoutes } from "./site-routes";
import type { CommandPost } from "./command-posts";
import type { DisplayPreference } from "./theme-preference";

export type CommandLink = {
  readonly kind: "link";
  readonly id: string;
  readonly group: string;
  readonly label: string;
  readonly href: string;
  readonly keywords: string;
};

export type CommandTheme = {
  readonly kind: "theme";
  readonly id: string;
  readonly group: "Theme";
  readonly label: string;
  readonly preference: DisplayPreference;
  readonly keywords: string;
};

export type CommandItem = CommandLink | CommandTheme;

/** Live `/design` section heading IDs from `apps/design/src/app/page.tsx`. */
export const designSectionLinks = [
  { id: "design-tokens", label: "Token palette", href: "/design#tokens-title" },
  { id: "design-type", label: "Type scale", href: "/design#type-title" },
  { id: "design-motion", label: "Motion", href: "/design#motion-title" },
  { id: "design-components", label: "Component states", href: "/design#components-title" },
  { id: "design-catalog", label: "Catalog", href: "/design#catalog-title-2" },
  { id: "design-registry", label: "Registry proof", href: "/design#registry-title" },
] as const;

const signedInLinks = [
  { id: "cms", label: "CMS", href: "/cms" },
  { id: "notes", label: "Notes", href: "/notes" },
  { id: "journal", label: "Journal", href: "/journal" },
  { id: "admin", label: "Admin", href: "/admin" },
  { id: "security", label: "Security", href: "/account/security" },
] as const;

const themeActions = [
  { id: "theme-light", label: "Light", preference: "light" },
  { id: "theme-dark", label: "Dark", preference: "dark" },
  { id: "theme-system", label: "System", preference: "system" },
] as const;

function pageKeywords(label: string, path: string): string {
  return `${label} ${path} page`;
}

export function commandCatalog(input: {
  readonly signedIn: boolean;
  readonly posts: readonly CommandPost[];
}): readonly CommandItem[] {
  const items: CommandItem[] = [];
  for (const route of siteMenuRoutes) {
    items.push({
      kind: "link",
      id: `page-${route.id}`,
      group: "Pages",
      label: route.label,
      href: route.path,
      keywords: pageKeywords(route.label, route.path),
    });
  }
  for (const group of siteMenuGroups) {
    for (const item of group.items) {
      if (item.kind !== "external") continue;
      items.push({
        kind: "link",
        id: `page-${item.id}`,
        group: "Pages",
        label: item.label,
        href: item.href,
        keywords: `${item.label} ${item.href} ${item.description} page`,
      });
    }
  }
  for (const post of input.posts) {
    items.push({
      kind: "link",
      id: `post-${post.slug}`,
      group: "Posts",
      label: post.title,
      href: `/blog/${post.slug}`,
      keywords: `${post.title} ${post.slug} blog post`,
    });
  }
  for (const section of designSectionLinks) {
    items.push({
      kind: "link",
      id: section.id,
      group: "Design",
      label: section.label,
      href: section.href,
      keywords: `${section.label} design section`,
    });
  }
  for (const action of themeActions) {
    items.push({
      kind: "theme",
      id: action.id,
      group: "Theme",
      label: action.label,
      preference: action.preference,
      keywords: `${action.label} theme appearance`,
    });
  }
  if (input.signedIn) {
    for (const link of signedInLinks) {
      items.push({
        kind: "link",
        id: `signed-in-${link.id}`,
        group: "Account",
        label: link.label,
        href: link.href,
        keywords: `${link.label} ${link.href} signed in`,
      });
    }
  }
  return items;
}

function haystack(item: CommandItem): string {
  return `${item.label} ${item.group} ${item.keywords} ${item.kind === "link" ? item.href : item.preference}`.toLowerCase();
}

export function filterCommandItems(items: readonly CommandItem[], query: string): readonly CommandItem[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return items;
  return items.filter((item) => haystack(item).includes(needle));
}

export function commandItemDomId(item: CommandItem): string {
  return `site-command-option-${item.id}`;
}
