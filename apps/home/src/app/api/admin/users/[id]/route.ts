import { updateAdminUserResponse } from "@snicol/auth/admin-http";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return updateAdminUserResponse(request, id);
}
