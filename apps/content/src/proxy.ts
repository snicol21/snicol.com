import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieName } from "@snicol/auth/session";
import { contentRequestDecision } from "@/gate";

function isPrivatePage(pathname: string): boolean {
  return (
    pathname === "/notes" ||
    pathname.startsWith("/notes/") ||
    pathname === "/journal" ||
    pathname.startsWith("/journal/")
  );
}

function privatePage(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}

export function proxy(request: NextRequest) {
  const decision = contentRequestDecision({
    pathname: request.nextUrl.pathname,
    token: request.cookies.get(sessionCookieName)?.value,
    nowMs: Date.now(),
    env: process.env,
  });
  if (decision.kind === "allow") {
    const response = NextResponse.next();
    return isPrivatePage(request.nextUrl.pathname) ? privatePage(response) : response;
  }
  const response = NextResponse.redirect(new URL(decision.location, request.url), 307);
  return isPrivatePage(request.nextUrl.pathname) ? privatePage(response) : response;
}

export const config = {
  matcher: ["/cms", "/cms/:path*", "/notes", "/notes/:path*", "/journal", "/journal/:path*"],
};
