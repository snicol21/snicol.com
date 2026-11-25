import { verifiedSessionGate, type SessionGateResult } from "@snicol/auth/gate";

const protectedPrefixes = ["/cms", "/notes", "/journal"] as const;

const cmsHomeNextPaths = [
  "/cms/login",
  "/cms/logout",
  "/cms/create-first-user",
  "/cms/forgot",
  "/cms/reset",
] as const;

function usesCmsHomeNext(pathname: string): boolean {
  return cmsHomeNextPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function contentRequestDecision(input: {
  readonly pathname: string;
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): SessionGateResult {
  if (input.pathname === "/cms/api" || input.pathname.startsWith("/cms/api/")) return { kind: "allow" };
  const decision = verifiedSessionGate({ ...input, prefixes: protectedPrefixes });
  if (decision.kind === "redirect" && usesCmsHomeNext(input.pathname)) {
    return { kind: "redirect", location: `/login?${new URLSearchParams({ next: "/cms" }).toString()}` };
  }
  return decision;
}
