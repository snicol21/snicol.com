import { NotFound as SiteNotFound } from "@snicol/ui/components/not-found";
import { pageIcons } from "@snicol/ui/site-icons";

export const metadata = {
  icons: pageIcons("blog"),
};

export default function NotFound() {
  return <SiteNotFound />;
}
