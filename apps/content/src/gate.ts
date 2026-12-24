import { verifiedSessionGate, type SessionGateResult } from "@snicol/auth/gate";
import { hasSectionAccess, sectionForPath } from "@snicol/auth/grants";
import { verifiedSession } from "@snicol/auth/session";
import { absolutePreviewLogin } from "../../../scripts/preview-host";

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

export async function contentRequestDecision(input: {
  readonly pathname: string;
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): Promise<SessionGateResult | { readonly kind: "forbid" }> {
  if (input.pathname === "/cms/api" || input.pathname.startsWith("/cms/api/")) return { kind: "allow" };
  const decision = await verifiedSessionGate({ ...input, prefixes: protectedPrefixes });
  if (decision.kind !== "allow") {
    const location = usesCmsHomeNext(input.pathname)
      ? `/login?${new URLSearchParams({ next: "/cms" }).toString()}`
      : decision.location;
    return { kind: "redirect", location: absolutePreviewLogin(location, input.env) };
  }
  const section = sectionForPath(input.pathname);
  if (!section || section === "admin") return decision;
  const session = await verifiedSession({ token: input.token, nowMs: input.nowMs, env: input.env });
  if (!session) return decision;
  if (!hasSectionAccess(session, section)) return { kind: "forbid" };
  return decision;
}
