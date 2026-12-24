import { totpSetupResponse } from "@snicol/auth/account-http";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return totpSetupResponse(request);
}
