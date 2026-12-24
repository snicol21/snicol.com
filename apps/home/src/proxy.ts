import { NextResponse, type NextRequest } from "next/server";
import { isOwnerSession } from "@snicol/auth/grants";
import { protectPrefixes } from "@snicol/auth/proxy";
import { sessionCookieName, verifiedSession } from "@snicol/auth/session";

const protectedPrefixes = ["/admin", "/account"] as const;

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export async function proxy(request: NextRequest) {
  const gated = await protectPrefixes(request, protectedPrefixes);
  if (gated.status !== 200 || !isAdminPath(request.nextUrl.pathname)) return gated;
  const session = await verifiedSession({
    token: request.cookies.get(sessionCookieName)?.value,
    nowMs: Date.now(),
  });
  if (session && !isOwnerSession(session)) {
    const denied = new NextResponse("Access denied", { status: 403 });
    denied.headers.set("Cache-Control", "private, no-store");
    denied.headers.set("X-Robots-Tag", "noindex");
    return denied;
  }
  return gated;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/account", "/account/:path*"],
};
