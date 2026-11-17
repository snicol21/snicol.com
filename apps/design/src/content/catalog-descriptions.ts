export const catalogDescriptions = {
  button:
    "The @snicol/ui Button. Default, secondary, outline, ghost, link, and destructive variants share one sizing and focus contract, with accessibility notes.",
  card: "The @snicol/ui Card has header, title, description, action, content, and footer parts that compose independently and render on the server.",
  badge:
    "The @snicol/ui Badge, a status or category marker in four variants. Every badge pairs color with a text label, so color never carries meaning alone.",
  separator:
    "The @snicol/ui Separator, a horizontal or vertical divider. It is decorative by default, so screen readers skip it unless it marks a real thematic break.",
  tabs: "The @snicol/ui Tabs switch between panels that share one region of the page. Arrow keys move between tabs, and the Tab key leaves the tab list in one stop.",
  "toggle-group":
    "The @snicol/ui Toggle Group, a set of pressed toggles with roving focus. Arrow keys move focus without changing the selection. Space or Enter selects.",
  tooltip:
    "The @snicol/ui Tooltip shows supplemental information on hover or keyboard focus. It opens on focus as it does on hover, so it is never mouse-only.",
} as const;

type CatalogDescriptionSlug = keyof typeof catalogDescriptions;

function isCatalogDescriptionSlug(slug: string): slug is CatalogDescriptionSlug {
  return Object.hasOwn(catalogDescriptions, slug);
}

export function catalogDescription(slug: string): string {
  if (!isCatalogDescriptionSlug(slug)) {
    throw new Error(`Missing catalog meta description for ${slug}`);
  }
  return catalogDescriptions[slug];
}
