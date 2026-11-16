import type { Metadata } from "next";
import { LoginPage } from "@snicol/auth/login-page";
import { signIn } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in | Spencer Nicol",
  description: "Sign in to snicol.com.",
  robots: { index: false, follow: false },
};

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  return <LoginPage searchParams={searchParams} signIn={signIn} />;
}
