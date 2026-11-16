import type { LoginQuery } from "./login-view";
import { loginView } from "./login-view";
import { LoginPanel } from "@snicol/ui/components/login-panel";

export async function LoginPage({
  searchParams,
  signIn,
}: {
  searchParams: Promise<LoginQuery>;
  signIn: (formData: FormData) => void | Promise<void>;
}) {
  const view = loginView(await searchParams);
  return <LoginPanel {...view} signIn={signIn} />;
}
