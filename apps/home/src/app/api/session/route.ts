import { sessionStatusResponse } from "@snicol/auth/session-status";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  return sessionStatusResponse(request);
}
