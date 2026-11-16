import { redirect } from "next/navigation";
import type { LoginQuery } from "./login-view";
import { loginView, signedInDestination } from "./login-view";
import { readCurrentSession } from "./require-session";
import { LoginPanel } from "@snicol/ui/components/login-panel";

export async function LoginPage({
  searchParams,
  signIn,
}: {
  searchParams: Promise<LoginQuery>;
  signIn: (formData: FormData) => void | Promise<void>;
}) {
  const query = await searchParams;
  const destination = signedInDestination(query, (await readCurrentSession()) !== undefined);
  if (destination) redirect(destination);
  return <LoginPanel {...loginView(query)} signIn={signIn} />;
}
