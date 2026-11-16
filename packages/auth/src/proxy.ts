import { NextResponse, type NextRequest } from "next/server";
import { sessionGate } from "./gate";
import { sessionCookieName } from "./session";

export function protectPrefixes(request: NextRequest, prefixes: readonly string[]): NextResponse {
  const decision = sessionGate({
    pathname: request.nextUrl.pathname,
    token: request.cookies.get(sessionCookieName)?.value,
    nowMs: Date.now(),
    prefixes,
  });
  if (decision.kind === "allow") return NextResponse.next();
  return NextResponse.redirect(new URL(decision.location, request.url), 307);
}
