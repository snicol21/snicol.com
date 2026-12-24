import { NextResponse, type NextRequest } from "next/server";
import { sessionGate } from "./gate";
import { sessionCookieName } from "./session";

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function protectPrefixes(request: NextRequest, prefixes: readonly string[]): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname;
  const decision = await sessionGate({
    pathname,
    token: request.cookies.get(sessionCookieName)?.value,
    nowMs: Date.now(),
    prefixes,
  });
  if (decision.kind === "allow") {
    const response = NextResponse.next();
    if (matchesPrefix(pathname, prefixes)) response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  const response = NextResponse.redirect(new URL(decision.location, request.url), 307);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
