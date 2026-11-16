import { readAuthConfig } from "./config";
import { loginRedirect, safeNextPath } from "./next-path";
import { readSession } from "./session";

export function sessionGate(input: {
  readonly pathname: string;
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly prefixes: readonly string[];
}): { readonly kind: "allow" } | { readonly kind: "redirect"; readonly location: string } {
  const protectedPath = input.prefixes.some(
    (prefix) => input.pathname === prefix || input.pathname.startsWith(`${prefix}/`),
  );
  if (!protectedPath) return { kind: "allow" };
  const nextPath = safeNextPath(input.pathname);
  const config = readAuthConfig();
  if (!config.ok) return { kind: "redirect", location: loginRedirect(nextPath) };
  const session = readSession(config.config.secret, input.token, input.nowMs);
  if (!session) return { kind: "redirect", location: loginRedirect(nextPath) };
  return { kind: "allow" };
}
