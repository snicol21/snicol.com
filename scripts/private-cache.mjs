const privatePaths = [
  "/notes",
  "/journal",
  "/cms/api/notes",
  "/cms/api/journal",
  "/cms/api/api-keys",
  "/cms/api/graphql",
  "/cms/api/graphql-playground",
];

function matches(pathname, path) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

/** Pages and APIs whose response must not be stored in a shared cache. */
export function isPrivateCachePath(pathname) {
  return privatePaths.some((path) => matches(pathname, path));
}

export const privateCacheControl = "private, no-store";
