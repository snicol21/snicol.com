import { passkeyLoginOptionsResponse } from "@snicol/auth/account-http";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return passkeyLoginOptionsResponse(request);
}
