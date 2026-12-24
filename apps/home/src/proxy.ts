import type { NextRequest } from "next/server";
import { protectPrefixes } from "@snicol/auth/proxy";

const protectedPrefixes = ["/admin", "/account"] as const;

export async function proxy(request: NextRequest) {
  return protectPrefixes(request, protectedPrefixes);
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/account", "/account/:path*"],
};
