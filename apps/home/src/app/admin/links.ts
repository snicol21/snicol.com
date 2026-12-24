import { pageListing } from "@snicol/ui/site-routes";

const adminPaths = ["/notes", "/journal", "/cms", "/account/security"] as const;

export const adminLinks = adminPaths.map((href) => {
  const listing = pageListing(href);
  return {
    href,
    title: listing.subtitle,
    hint: href === "/account/security" ? "Passkeys, authenticator backup, and sessions." : listing.label,
  };
});
