import { deleteCredentialResponse } from "@snicol/auth/account-http";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return deleteCredentialResponse(request, id);
}
