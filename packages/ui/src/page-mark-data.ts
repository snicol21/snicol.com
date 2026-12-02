export const pageMarkIds = [
  "blog",
  "notes",
  "journal",
  "portfolio",
  "design",
  "cli",
  "about",
  "now",
  "resume",
  "login",
  "admin",
  "cms",
] as const;

export type PageMarkId = (typeof pageMarkIds)[number];

export type MarkId = PageMarkId | "sign-out";

export type MarkShape =
  | { readonly kind: "path"; readonly d: string }
  | { readonly kind: "circle"; readonly cx: number; readonly cy: number; readonly r: number; readonly fill?: true }
  | { readonly kind: "rect"; readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly rx?: number };

export const pageMarkTitles = {
  blog: "Blog",
  notes: "Notes",
  journal: "Journal",
  portfolio: "Portfolio",
  design: "Design",
  cli: "CLI",
  about: "About",
  now: "Now",
  resume: "Resume",
  login: "Sign in",
  admin: "Admin",
  cms: "CMS",
} as const satisfies Record<PageMarkId, string>;

/**
 * 16-unit strokes drawn from the Lucide shapes. Stroke width, caps, and joins
 * live on the SVG element, not on each shape.
 */
export const pageMarks = {
  blog: [
    { kind: "path", d: "M 8.667 14 h 5.333" },
    {
      kind: "path",
      d: "M 14.116 4.541 a 0.667 0.667 0 0 0 -2.657 -2.658 L 2.561 10.783 a 1.333 1.333 0 0 0 -0.333 0.553 l -0.881 2.901 a 0.333 0.333 0 0 0 0.415 0.415 l 2.902 -0.88 a 1.333 1.333 0 0 0 0.553 -0.331 z",
    },
  ],
  notes: [
    {
      kind: "path",
      d: "M 10.667 2 H 3.333 a 1.333 1.333 0 0 0 -1.333 1.333 v 9.333 a 1.333 1.333 0 0 0 1.333 1.333 h 9.333 a 1.333 1.333 0 0 0 1.333 -1.333 V 5.333 Z",
    },
    { kind: "path", d: "M 10 2 v 2.667 a 1.333 1.333 0 0 0 1.333 1.333 h 2.667" },
  ],
  journal: [
    { kind: "path", d: "M 8 4.667 v 9.333" },
    {
      kind: "path",
      d: "M 2 12 a 0.667 0.667 0 0 1 -0.667 -0.667 V 2.667 a 0.667 0.667 0 0 1 0.667 -0.667 h 3.333 a 2.667 2.667 0 0 1 2.667 2.667 2.667 2.667 0 0 1 2.667 -2.667 h 3.333 a 0.667 0.667 0 0 1 0.667 0.667 v 8.667 a 0.667 0.667 0 0 1 -0.667 0.667 h -4 a 2 2 0 0 0 -2 2 2 2 0 0 0 -2 -2 z",
    },
  ],
  portfolio: [
    { kind: "path", d: "M 10.667 13.333 V 2.667 a 1.333 1.333 0 0 0 -1.333 -1.333 h -2.667 a 1.333 1.333 0 0 0 -1.333 1.333 v 10.667" },
    { kind: "rect", x: 1.333, y: 4, width: 13.333, height: 9.333, rx: 1.333 },
  ],
  design: [
    {
      kind: "path",
      d: "M 8 14.667 a 0.667 0.667 0 0 1 0 -13.333 6.667 6 0 0 1 6.667 6 3.333 3.333 0 0 1 -3.333 3.333 h -1.5 a 1.167 1.167 0 0 0 -0.933 1.867 l 0.2 0.267 a 1.167 1.167 0 0 1 -0.933 1.867 z",
    },
    { kind: "circle", cx: 9, cy: 4.333, r: 0.333, fill: true },
    { kind: "circle", cx: 11.667, cy: 7, r: 0.333, fill: true },
    { kind: "circle", cx: 4.333, cy: 8.333, r: 0.333, fill: true },
    { kind: "circle", cx: 5.667, cy: 5, r: 0.333, fill: true },
  ],
  cli: [
    { kind: "path", d: "m 4.667 7.333 1.333 -1.333 -1.333 -1.333" },
    { kind: "path", d: "M 7.333 8.667 h 2.667" },
    { kind: "rect", x: 2, y: 2, width: 12, height: 12, rx: 1.333 },
  ],
  about: [
    { kind: "path", d: "M 12.667 14 v -1.333 a 2.667 2.667 0 0 0 -2.667 -2.667 H 6 a 2.667 2.667 0 0 0 -2.667 2.667 v 1.333" },
    { kind: "circle", cx: 8, cy: 4.667, r: 2.667 },
  ],
  now: [
    { kind: "circle", cx: 8, cy: 8, r: 2.667 },
    { kind: "path", d: "M 8 1.333 v 1.333" },
    { kind: "path", d: "M 8 13.333 v 1.333" },
    { kind: "path", d: "m 3.287 3.287 0.94 0.94" },
    { kind: "path", d: "m 11.773 11.773 0.94 0.94" },
    { kind: "path", d: "M 1.333 8 h 1.333" },
    { kind: "path", d: "M 13.333 8 h 1.333" },
    { kind: "path", d: "m 4.227 11.773 -0.94 0.94" },
    { kind: "path", d: "m 12.713 3.287 -0.94 0.94" },
  ],
  resume: [
    {
      kind: "path",
      d: "M 10 1.333 H 4 a 1.333 1.333 0 0 0 -1.333 1.333 v 10.667 a 1.333 1.333 0 0 0 1.333 1.333 h 8 a 1.333 1.333 0 0 0 1.333 -1.333 V 4.667 Z",
    },
    { kind: "path", d: "M 9.333 1.333 v 2.667 a 1.333 1.333 0 0 0 1.333 1.333 h 2.667" },
    { kind: "path", d: "M 6.667 6 H 5.333" },
    { kind: "path", d: "M 10.667 8.667 H 5.333" },
    { kind: "path", d: "M 10.667 11.333 H 5.333" },
  ],
  login: [
    { kind: "path", d: "m 6.667 11.333 3.333 -3.333 -3.333 -3.333" },
    { kind: "path", d: "M 10 8 H 2" },
    { kind: "path", d: "M 10 2 h 2.667 a 1.333 1.333 0 0 1 1.333 1.333 v 9.333 a 1.333 1.333 0 0 1 -1.333 1.333 h -2.667" },
  ],
  admin: [
    { kind: "rect", x: 2, y: 2, width: 4.667, height: 6, rx: 0.667 },
    { kind: "rect", x: 9.333, y: 2, width: 4.667, height: 3.333, rx: 0.667 },
    { kind: "rect", x: 9.333, y: 8, width: 4.667, height: 6, rx: 0.667 },
    { kind: "rect", x: 2, y: 10.667, width: 4.667, height: 3.333, rx: 0.667 },
  ],
  cms: [
    {
      kind: "path",
      d: "M 8 2 H 3.333 a 1.333 1.333 0 0 0 -1.333 1.333 v 9.333 a 1.333 1.333 0 0 0 1.333 1.333 h 9.333 a 1.333 1.333 0 0 0 1.333 -1.333 v -4.667",
    },
    {
      kind: "path",
      d: "M 12.25 1.75 a 0.667 0.667 0 0 1 2 2 l -6.009 6.009 a 1.333 1.333 0 0 1 -0.569 0.337 l -1.915 0.56 a 0.333 0.333 0 0 1 -0.413 -0.413 l 0.56 -1.915 a 1.333 1.333 0 0 1 0.337 -0.568 z",
    },
  ],
  "sign-out": [
    { kind: "path", d: "m 10.667 11.333 3.333 -3.333 -3.333 -3.333" },
    { kind: "path", d: "M 14 8 H 6" },
    { kind: "path", d: "M 6 14 H 3.333 a 1.333 1.333 0 0 1 -1.333 -1.333 V 3.333 a 1.333 1.333 0 0 1 1.333 -1.333 h 2.667" },
  ],
} as const satisfies Record<MarkId, readonly MarkShape[]>;

export function pageMarkIdFromPath(path: string): PageMarkId | undefined {
  for (const id of pageMarkIds) {
    const prefix = `/${id}`;
    if (path === prefix || path.startsWith(`${prefix}/`)) return id;
  }
  return undefined;
}
