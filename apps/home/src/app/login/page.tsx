import { LoginPage } from "@snicol/auth/login-page";
import { sitePageMetadata } from "@snicol/ui/site-title";
import { signIn } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = sitePageMetadata("Login", {
  description: "Sign in to snicol.com.",
  robots: { index: false, follow: false },
});

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  return <LoginPage searchParams={searchParams} signIn={signIn} />;
}
