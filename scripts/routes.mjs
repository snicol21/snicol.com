export const routes = [
  { name: "design", prefix: "/design", port: 3003, originEnv: "DESIGN_ORIGIN" },
  { name: "portfolio", prefix: "/portfolio", port: 3001, originEnv: "PORTFOLIO_ORIGIN" },
  { name: "home", prefix: "/", port: 3000, originEnv: "HOME_ORIGIN" },
];

export function owner(pathname) {
  return routes.find(({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ?? routes.at(-1);
}

export function rewrites(origins) {
  return routes.flatMap(({ prefix, originEnv }) => {
    const origin = origins[originEnv];
    if (!origin) throw new Error(`${originEnv} is required`);
    const url = new URL(origin);
    if (!["https:", "http:"].includes(url.protocol) || url.pathname !== "/" || url.search || url.hash) {
      throw new Error(`${originEnv} must be an HTTP(S) origin without a path`);
    }
    const base = url.origin;
    return [
      { source: prefix, destination: base + prefix },
      { source: prefix === "/" ? "/:path*" : `${prefix}/:path*`, destination: base + (prefix === "/" ? "/:path*" : `${prefix}/:path*`) },
    ];
  });
}
