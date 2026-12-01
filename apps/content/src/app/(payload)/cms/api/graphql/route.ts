import { unauthorizedAgentResponse } from "@/agent-auth";
import { privateDenied } from "@/private-api";

async function deny(request?: Request): Promise<Response> {
  if (request) {
    const rejected = await unauthorizedAgentResponse(request);
    if (rejected) return rejected;
  }
  return privateDenied();
}

export const GET = deny;
export const POST = deny;
export const PUT = deny;
export const PATCH = deny;
export const DELETE = deny;
export const OPTIONS = deny;
