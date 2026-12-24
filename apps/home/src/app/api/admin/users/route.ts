import { createAdminUserResponse, listAdminUsersResponse } from "@snicol/auth/admin-http";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  return listAdminUsersResponse(request);
}

export async function POST(request: Request): Promise<Response> {
  return createAdminUserResponse(request);
}
