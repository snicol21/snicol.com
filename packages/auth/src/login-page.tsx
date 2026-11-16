import type { LoginQuery } from "./login-view";
import { loginView } from "./login-view";
import { readCurrentSession } from "./require-session";
import { LoginPanel } from "@snicol/ui/components/login-panel";

export async function LoginPage({
  searchParams,
  signIn,
}: {
  searchParams: Promise<LoginQuery>;
  signIn: (formData: FormData) => void | Promise<void>;
}) {
  const view = loginView(await searchParams);
  const signedIn = (await readCurrentSession()) !== undefined;
  return <LoginPanel {...view} signedIn={signedIn} signIn={signIn} />;
}
