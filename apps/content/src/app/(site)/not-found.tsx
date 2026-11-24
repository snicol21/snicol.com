import { NotFound as SiteNotFound } from "@snicol/ui/components/not-found";
import { siteMetadata } from "@/site-metadata";

export const metadata = siteMetadata.sitePageMetadata("Not found");

export default function NotFound() {
  return <SiteNotFound />;
}
