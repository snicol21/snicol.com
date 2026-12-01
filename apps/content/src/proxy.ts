import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieName } from "@snicol/auth/session";
import { contentRequestDecision } from "@/gate";

export function proxy(request: NextRequest) {
  const decision = contentRequestDecision({
    pathname: request.nextUrl.pathname,
    token: request.cookies.get(sessionCookieName)?.value,
    nowMs: Date.now(),
    env: process.env,
  });
  if (decision.kind === "allow") return NextResponse.next();
  return NextResponse.redirect(new URL(decision.location, request.url), 307);
}

export const config = {
  matcher: ["/cms", "/cms/:path*", "/notes", "/notes/:path*", "/journal", "/journal/:path*"],
};
