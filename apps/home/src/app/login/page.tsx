import { LoginPage } from "@snicol/auth/login-page";
import { siteMetadata } from "@/site-metadata";
import { signIn } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = siteMetadata.sitePageMetadata("Login", {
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
