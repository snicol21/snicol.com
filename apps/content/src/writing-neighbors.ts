/** Newest-first lists: previous is the older neighbor, next is the newer neighbor. */
export function writingNeighbors<T extends { readonly slug: string }>(
  items: readonly T[],
  slug: string,
): { readonly previous?: T; readonly next?: T } {
  const index = items.findIndex((item) => item.slug === slug);
  if (index < 0) return {};
  return {
    previous: items[index + 1],
    next: index > 0 ? items[index - 1] : undefined,
  };
}
