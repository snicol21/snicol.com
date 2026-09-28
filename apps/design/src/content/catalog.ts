export type ComponentStatus = "stable" | "beta" | "experimental";

export interface CatalogExample {
  readonly id: string;
  readonly label: string;
  readonly description: string;
}

export interface CatalogEntry {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly status: ComponentStatus;
  readonly serverExamples: readonly CatalogExample[];
  readonly clientExamples: readonly CatalogExample[];
  readonly a11yNotes: readonly string[];
}

export const catalog: readonly CatalogEntry[] = [
  {
    slug: "button",
    title: "Button",
    summary:
      "The primitive for a single committed action. Six variants share one sizing and focus contract.",
    status: "stable",
    serverExamples: [
      {
        id: "variants",
        label: "Variants",
        description:
          "Default, secondary, outline, ghost, link, and destructive, rendered as static markup with no client boundary.",
      },
    ],
    clientExamples: [
      {
        id: "disabled",
        label: "Disabled state",
        description:
          "A disabled button exposes the disabled attribute and drops its accessible action from the tab order's activation path.",
      },
    ],
    a11yNotes: [
      "Icon-only buttons must carry an aria-label; the visible label is what screen readers announce otherwise.",
      "Disabled buttons remain focusable-adjacent but must never silently swallow a required action. Explain why in adjacent text.",
    ],
  },
  {
    slug: "card",
    title: "Card",
    summary:
      "A structural container with header, title, description, action, content, and footer parts that compose independently.",
    status: "stable",
    serverExamples: [
      {
        id: "composition",
        label: "Full composition",
        description:
          "CardHeader, CardTitle, CardDescription, CardAction, CardContent, and CardFooter used together, entirely server-rendered.",
      },
    ],
    clientExamples: [],
    a11yNotes: [
      "A card is a layout primitive, not a landmark. Give the surrounding section its own heading and aria-labelledby.",
      "CardAction sits in the header grid; keep it a real interactive element, not a decorative icon.",
    ],
  },
  {
    slug: "badge",
    title: "Badge",
    summary: "A compact status or category marker, never the sole carrier of meaning.",
    status: "stable",
    serverExamples: [
      {
        id: "variants",
        label: "Variants",
        description: "Default, secondary, destructive, and outline, rendered statically.",
      },
    ],
    clientExamples: [],
    a11yNotes: [
      "Color alone must not convey status; pair every badge with a text label (this catalog never ships a color-only badge).",
    ],
  },
  {
    slug: "separator",
    title: "Separator",
    summary: "A decorative or semantic divider between grouped content, horizontal or vertical.",
    status: "stable",
    serverExamples: [],
    clientExamples: [
      {
        id: "orientation",
        label: "Orientation",
        description:
          "Horizontal and vertical separators; decorative by default so screen readers skip past pure visual dividers.",
      },
    ],
    a11yNotes: [
      "Set decorative={false} only when the separator marks a real thematic break a screen reader user needs announced.",
    ],
  },
  {
    slug: "tabs",
    title: "Tabs",
    summary: "Switches between mutually exclusive panels sharing one region of the page.",
    status: "stable",
    serverExamples: [],
    clientExamples: [
      {
        id: "keyboard",
        label: "Keyboard navigation",
        description:
          "Arrow keys move between triggers and activate the matching panel; Tab exits the tablist as one stop.",
      },
    ],
    a11yNotes: [
      "Every TabsTrigger needs visible, distinguishing text. Icon-only tabs must add an aria-label.",
      "Don't nest interactive widgets that also claim arrow-key navigation inside a TabsContent panel without testing focus order.",
    ],
  },
  {
    slug: "toggle-group",
    title: "Toggle Group",
    summary: "A set of mutually exclusive or independent pressed toggles, rendered as one roving-focus group.",
    status: "beta",
    serverExamples: [],
    clientExamples: [
      {
        id: "keyboard",
        label: "Keyboard activation",
        description:
          "Arrow keys rove focus across items without changing selection; Space or Enter selects the focused item.",
      },
    ],
    a11yNotes: [
      "type=\"single\" groups need an accessible group label (aria-label or aria-labelledby) describing the choice being made.",
      "Every item needs its own accessible name. A bare icon glyph is not one.",
    ],
  },
  {
    slug: "tooltip",
    title: "Tooltip",
    summary: "Supplemental, non-essential information shown on hover or keyboard focus of its trigger.",
    status: "beta",
    serverExamples: [],
    clientExamples: [
      {
        id: "focus",
        label: "Focus and hover parity",
        description:
          "The tooltip opens on keyboard focus exactly as it does on hover, so the information is never mouse-only.",
      },
    ],
    a11yNotes: [
      "A tooltip must never be the only way to reach information required to use its trigger. Treat it as supplemental only.",
      "TooltipProvider must wrap the app once; nesting extra providers changes the default open/close delay unexpectedly.",
    ],
  },
] as const;

export function getCatalogEntry(slug: string): CatalogEntry | undefined {
  return catalog.find((entry) => entry.slug === slug);
}
