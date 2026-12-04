import { LoginPage } from "@snicol/auth/login-page";
import { pageIcons } from "@snicol/ui/site-icons";
import { siteMetadata } from "@/site-metadata";
import { signIn } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  ...siteMetadata.sitePageMetadata("Sign in", {
    description: "Sign in to snicol.com.",
    robots: { index: false, follow: false },
  }),
  icons: pageIcons("login"),
};

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  return <LoginPage searchParams={searchParams} signIn={signIn} />;
}
