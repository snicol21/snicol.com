import { verifyInternalSession } from "@/internal-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return verifyInternalSession(request);
}
