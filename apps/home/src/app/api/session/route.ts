import { sessionStatusResponse } from "@snicol/auth/session-status";

export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  return sessionStatusResponse(request);
}
