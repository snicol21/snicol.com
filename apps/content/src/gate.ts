import { verifiedSessionGate, type SessionGateResult } from "@snicol/auth/gate";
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
}): Promise<SessionGateResult> {
  if (input.pathname === "/cms/api" || input.pathname.startsWith("/cms/api/")) return { kind: "allow" };
  const decision = await verifiedSessionGate({ ...input, prefixes: protectedPrefixes });
  if (decision.kind === "allow") return decision;
  const location = usesCmsHomeNext(input.pathname)
    ? `/login?${new URLSearchParams({ next: "/cms" }).toString()}`
    : decision.location;
  return { kind: "redirect", location: absolutePreviewLogin(location, input.env) };
}
