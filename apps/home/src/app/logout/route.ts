import { logoutResponse } from "@snicol/auth/http";

export function POST(request: Request) {
  return logoutResponse(request);
}
