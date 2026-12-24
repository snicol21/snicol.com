export const contentAssetPrefix = "/content-static";

export const routes = [
  { name: "design", prefixes: ["/design"], port: 3003, originEnv: "DESIGN_ORIGIN" },
  { name: "portfolio", prefixes: ["/portfolio"], port: 3001, originEnv: "PORTFOLIO_ORIGIN" },
  {
    name: "content",
    prefixes: ["/blog", "/til", "/notes", "/journal", "/cms", contentAssetPrefix],
    port: 3004,
    originEnv: "CONTENT_ORIGIN",
  },
  { name: "home", prefixes: ["/icons", "/"], port: 3000, originEnv: "HOME_ORIGIN" },
];

/** First-level pages, plus the CMS collection lists that use the same header. */
export const pageHeaderRoutes = [
  { path: "/", access: "public", source: "apps/home/src/app/page.tsx" },
  { path: "/portfolio", access: "public", source: "apps/portfolio/src/app/page.tsx" },
  { path: "/resume", access: "public", source: "apps/home/src/app/resume/page.tsx" },
  { path: "/now", access: "public", source: "apps/home/src/app/now/page.tsx" },
  { path: "/uses", access: "public", source: "apps/home/src/app/uses/page.tsx" },
  { path: "/about", access: "public", source: "apps/home/src/app/about/page.tsx" },
  { path: "/blog", access: "public", source: "apps/content/src/app/(site)/blog/page.tsx" },
  { path: "/til", access: "public", source: "apps/content/src/app/(site)/til/page.tsx" },
  { path: "/design", access: "public", source: "apps/design/src/app/page.tsx" },
  { path: "/cli", access: "public", source: "apps/home/src/app/cli/page.tsx" },
  { path: "/notes", access: "gated", source: "apps/content/src/app/(site)/private-writing-view.tsx" },
  { path: "/journal", access: "gated", source: "apps/content/src/app/(site)/private-writing-view.tsx" },
  { path: "/cms", access: "gated", source: "apps/content/src/admin/intro.tsx" },
  { path: "/login", access: "public", source: "packages/ui/src/components/login-panel.tsx" },
  { path: "/admin", access: "gated", source: "apps/home/src/app/admin/page.tsx" },
  { path: "/cms/collections/posts", access: "gated", source: "apps/content/src/admin/collection-list.tsx" },
  { path: "/cms/collections/media", access: "gated", source: "apps/content/src/admin/collection-list.tsx" },
  { path: "/cms/collections/users", access: "gated", source: "apps/content/src/admin/collection-list.tsx" },
  { path: "/cms/collections/notes", access: "gated", source: "apps/content/src/admin/collection-list.tsx" },
  { path: "/cms/collections/journal", access: "gated", source: "apps/content/src/admin/collection-list.tsx" },
  { path: "/cms/collections/til", access: "gated", source: "apps/content/src/admin/collection-list.tsx" },
  { path: "/account/security", access: "gated", source: "apps/home/src/app/account/security/page.tsx" },
];

export const firstLevelRoutes = pageHeaderRoutes.filter((route) => route.path.split("/").length <= 2);

export function owner(pathname) {
  return (
    routes.find((route) =>
      route.prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)),
    ) ?? routes.at(-1)
  );
}

export function rewrites(origins) {
  return routes.flatMap(({ prefixes, originEnv }) => {
    const origin = origins[originEnv];
    if (!origin) throw new Error(`${originEnv} is required`);
    const url = new URL(origin);
    if (!["https:", "http:"].includes(url.protocol) || url.pathname !== "/" || url.search || url.hash) {
      throw new Error(`${originEnv} must be an HTTP(S) origin without a path`);
    }
    const base = url.origin;
    return prefixes.flatMap((prefix) => [
      { source: prefix, destination: base + prefix },
      {
        source: prefix === "/" ? "/:path*" : `${prefix}/:path*`,
        destination: base + (prefix === "/" ? "/:path*" : `${prefix}/:path*`),
      },
    ]);
  });
}
