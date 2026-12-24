export const familyStoryOrigin = "https://family.snicol.com";

/** Permanent redirect target for `/family` and `/family/*`. Other paths stay on this site. */
export function familyStoryRedirectLocation(pathname, search = "") {
  if (pathname === "/family" || pathname === "/family/") {
    return `${familyStoryOrigin}/${search}`;
  }
  if (pathname.startsWith("/family/")) {
    return `${familyStoryOrigin}${pathname.slice("/family".length)}${search}`;
  }
  return undefined;
}
