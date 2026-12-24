import { commandDesignPages, commandPortfolioProjects, type CommandTil } from "./command-details";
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
  { id: "design-motion", label: "Motion section", href: "/design#motion-title" },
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

const writingPaths = new Set(["/blog", "/til"]);
const workPaths = new Set(["/portfolio", "/design", "/cli"]);
const aboutPaths = new Set(["/", "/about", "/now", "/uses", "/resume"]);

function pageKeywords(label: string, path: string): string {
  return `${label} ${path} page`;
}

function pageGroup(path: string): "Writing" | "Work & Apps" | "About" {
  if (writingPaths.has(path)) return "Writing";
  if (workPaths.has(path)) return "Work & Apps";
  if (aboutPaths.has(path)) return "About";
  return "About";
}

export function commandCatalog(input: {
  readonly signedIn: boolean;
  readonly posts: readonly CommandPost[];
  readonly tils?: readonly CommandTil[];
}): readonly CommandItem[] {
  const items: CommandItem[] = [];
  for (const route of siteMenuRoutes) {
    items.push({
      kind: "link",
      id: `page-${route.id}`,
      group: pageGroup(route.path),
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
        group: "Work & Apps",
        label: item.label,
        href: item.href,
        keywords: `${item.label} ${item.href} ${item.description} page`,
      });
    }
  }
  for (const project of commandPortfolioProjects) {
    items.push({
      kind: "link",
      id: `project-${project.slug}`,
      group: "Work & Apps",
      label: project.title,
      href: `/portfolio/${project.slug}`,
      keywords: `${project.title} ${project.slug} portfolio project`,
    });
  }
  for (const page of commandDesignPages) {
    items.push({
      kind: "link",
      id: `design-page-${page.slug}`,
      group: "Work & Apps",
      label: page.title,
      href: page.href,
      keywords: `${page.title} ${page.slug} design catalog component`,
    });
  }
  for (const post of input.posts) {
    items.push({
      kind: "link",
      id: `post-${post.slug}`,
      group: "Writing",
      label: post.title,
      href: `/blog/${post.slug}`,
      keywords: `${post.title} ${post.slug} blog post`,
    });
  }
  for (const note of input.tils ?? []) {
    items.push({
      kind: "link",
      id: `til-${note.slug}`,
      group: "Writing",
      label: note.title,
      href: `/til#${note.slug}`,
      keywords: `${note.title} ${note.slug} til today i learned`,
    });
  }
  for (const section of designSectionLinks) {
    items.push({
      kind: "link",
      id: section.id,
      group: "Work & Apps",
      label: section.label,
      href: section.href,
      keywords: `${section.label} design section`,
    });
  }
  if (!input.signedIn) {
    items.push({
      kind: "link",
      id: "page-login",
      group: "Account",
      label: "Sign in",
      href: "/login",
      keywords: "Sign in /login account",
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
