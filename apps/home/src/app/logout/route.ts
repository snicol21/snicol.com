import { logoutResponse } from "@snicol/auth/http";

export async function POST(request: Request) {
  return logoutResponse(request);
}
