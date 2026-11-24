export const contentAssetPrefix = "/content-static";

export const routes = [
  { name: "design", prefixes: ["/design"], port: 3003, originEnv: "DESIGN_ORIGIN" },
  { name: "portfolio", prefixes: ["/portfolio"], port: 3001, originEnv: "PORTFOLIO_ORIGIN" },
  {
    name: "content",
    prefixes: ["/blog", "/notes", "/journal", "/cms", contentAssetPrefix],
    port: 3004,
    originEnv: "CONTENT_ORIGIN",
  },
  { name: "home", prefixes: ["/"], port: 3000, originEnv: "HOME_ORIGIN" },
];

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
