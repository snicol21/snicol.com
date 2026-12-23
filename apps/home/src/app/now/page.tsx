import { pageIcons } from "@snicol/ui/site-icons";
import { loadNowPage } from "@/content/now-page";
import { siteMetadata } from "@/site-metadata";
import { NowView } from "./now-view";

export const revalidate = 600;

export const metadata = {
  ...siteMetadata.sitePageMetadata("Now", {
    description:
      "What Spencer Nicol is building now: snicol.com and its design system, @snicol/ui, plus Automated Insights, a research app at Mayo Clinic Platform.",
    path: "/now",
  }),
  icons: pageIcons("now"),
};

export default async function NowPage() {
  const page = await loadNowPage();
  return <NowView page={page} />;
}
