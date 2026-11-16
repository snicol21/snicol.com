import type { NextRequest } from "next/server";
import { protectPrefixes } from "@snicol/auth/proxy";

const protectedPrefixes = ["/admin"] as const;

export function proxy(request: NextRequest) {
  return protectPrefixes(request, protectedPrefixes);
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
