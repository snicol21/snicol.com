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

function isCmsDocument(pathname: string): boolean {
  return pathname === "/cms" || (pathname.startsWith("/cms/") && !pathname.startsWith("/cms/api"));
}

function privatePage(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}

export async function proxy(request: NextRequest) {
  const decision = await contentRequestDecision({
    pathname: request.nextUrl.pathname,
    token: request.cookies.get(sessionCookieName)?.value,
    nowMs: Date.now(),
    env: process.env,
  });
  const pathname = request.nextUrl.pathname;
  const sealed = isPrivatePage(pathname) || isCmsDocument(pathname);
  if (decision.kind === "allow") {
    const response = NextResponse.next();
    return sealed ? privatePage(response) : response;
  }
  if (decision.kind === "forbid") {
    const response = new NextResponse("Access denied", { status: 403 });
    return sealed ? privatePage(response) : response;
  }
  const response = NextResponse.redirect(new URL(decision.location, request.url), 307);
  return sealed ? privatePage(response) : response;
}

export const config = {
  matcher: ["/cms", "/cms/:path*", "/notes", "/notes/:path*", "/journal", "/journal/:path*"],
};
