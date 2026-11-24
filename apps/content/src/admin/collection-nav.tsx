/** Reachable from the site menu. The wordmark also goes home. */
export const cmsMenuLinks = [
  { href: "/", label: "Back to snicol.com" },
  { href: "/admin", label: "Admin hub" },
] as const;

/**
 * Replaces Payload's left nav. The first grid cell has to exist or the
 * document column collapses into the closed nav track. The site bar is the nav.
 */
export function CmsNav() {
  return <div aria-hidden="true" style={{ width: 0 }} />;
}
