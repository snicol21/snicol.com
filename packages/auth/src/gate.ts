import { readAuthConfig } from "./config";
import { loginRedirect, safeNextPath } from "./next-path";
import { readSession } from "./session";
import { verifiedSession } from "./verified-session";

export type SessionGateResult = { readonly kind: "allow" } | { readonly kind: "redirect"; readonly location: string };

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function sessionGate(input: {
  readonly pathname: string;
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly prefixes: readonly string[];
}): SessionGateResult {
  if (!matchesPrefix(input.pathname, input.prefixes)) return { kind: "allow" };
  const nextPath = safeNextPath(input.pathname);
  const config = readAuthConfig();
  if (!config.ok) return { kind: "redirect", location: loginRedirect(nextPath) };
  const session = readSession(config.config.secret, input.token, input.nowMs);
  if (!session) return { kind: "redirect", location: loginRedirect(nextPath) };
  return { kind: "allow" };
}

/** Trusts `snicol_session` when `SNICOL_AUTH_SECRET` is set. Does not read the password hash. */
export function verifiedSessionGate(input: {
  readonly pathname: string;
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly prefixes: readonly string[];
  readonly env?: NodeJS.ProcessEnv;
}): SessionGateResult {
  if (!matchesPrefix(input.pathname, input.prefixes)) return { kind: "allow" };
  const nextPath = safeNextPath(input.pathname);
  const session = verifiedSession({ token: input.token, nowMs: input.nowMs, env: input.env });
  if (!session) return { kind: "redirect", location: loginRedirect(nextPath) };
  return { kind: "allow" };
}
