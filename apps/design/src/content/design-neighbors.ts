import { catalog } from "./catalog";

export type DesignNeighbor = {
  readonly href: string;
  readonly title: string;
};

export const designTraversalPages: readonly DesignNeighbor[] = [
  { href: "/design/motion", title: "Motion" },
  ...catalog.map((entry) => ({ href: `/design/catalog/${entry.slug}`, title: entry.title })),
];

export function designNeighbors(pathname: string): {
  readonly previous?: DesignNeighbor;
  readonly next?: DesignNeighbor;
} | null {
  const index = designTraversalPages.findIndex((page) => page.href === pathname);
  if (index < 0) return null;
  return {
    previous: index > 0 ? designTraversalPages[index - 1] : undefined,
    next: index < designTraversalPages.length - 1 ? designTraversalPages[index + 1] : undefined,
  };
}
