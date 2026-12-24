import { readAuthConfig } from "./config";
import { loginRedirect, safeNextPath } from "./next-path";
import { readAuthSession } from "./session-lookup";
import { verifiedSession } from "./verified-session";

export type SessionGateResult = { readonly kind: "allow" } | { readonly kind: "redirect"; readonly location: string };

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function sessionGate(input: {
  readonly pathname: string;
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly prefixes: readonly string[];
}): Promise<SessionGateResult> {
  if (!matchesPrefix(input.pathname, input.prefixes)) return { kind: "allow" };
  const nextPath = safeNextPath(input.pathname);
  const config = readAuthConfig();
  if (!config.ok) return { kind: "redirect", location: loginRedirect(nextPath) };
  const session = await readAuthSession({
    secret: config.config.secret,
    token: input.token,
    nowMs: input.nowMs,
  });
  if (!session) return { kind: "redirect", location: loginRedirect(nextPath) };
  return { kind: "allow" };
}

/** Trusts `snicol_session` when `SNICOL_AUTH_SECRET` is set. Does not read the password hash. */
export async function verifiedSessionGate(input: {
  readonly pathname: string;
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly prefixes: readonly string[];
  readonly env?: NodeJS.ProcessEnv;
}): Promise<SessionGateResult> {
  if (!matchesPrefix(input.pathname, input.prefixes)) return { kind: "allow" };
  const nextPath = safeNextPath(input.pathname);
  const session = await verifiedSession({ token: input.token, nowMs: input.nowMs, env: input.env });
  if (!session) return { kind: "redirect", location: loginRedirect(nextPath) };
  return { kind: "allow" };
}
