import { verifiedSessionGate, type SessionGateResult } from "@snicol/auth/gate";

const protectedPrefixes = ["/cms", "/notes", "/journal"] as const;

export function contentRequestDecision(input: {
  readonly pathname: string;
  readonly token: string | undefined;
  readonly nowMs: number;
  readonly env?: NodeJS.ProcessEnv;
}): SessionGateResult {
  if (input.pathname === "/cms/api" || input.pathname.startsWith("/cms/api/")) return { kind: "allow" };
  return verifiedSessionGate({ ...input, prefixes: protectedPrefixes });
}
