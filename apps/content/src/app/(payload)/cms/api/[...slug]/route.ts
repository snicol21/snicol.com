import config from "@payload-config";
import { REST_DELETE, REST_GET, REST_OPTIONS, REST_PATCH, REST_POST, REST_PUT } from "@payloadcms/next/routes";
import { unauthorizedAgentResponse } from "@/agent-auth";
import { privateApiResponse } from "@/private-api";

type Args = { params: Promise<{ slug: string[] }> };
type Handler = (request: Request, args: Args) => Promise<Response> | Response;

function guarded(handler: Handler): Handler {
  return async (request, args) => {
    const params = await args.params;
    const rejected = await unauthorizedAgentResponse(request);
    if (rejected) {
      return privateApiResponse({
        cookie: request.headers.get("cookie"),
        response: rejected,
        slug: params.slug,
      });
    }
    const response = await handler(request, { params: Promise.resolve(params) });
    return privateApiResponse({
      cookie: request.headers.get("cookie"),
      response,
      slug: params.slug,
    });
  };
}

export const GET = guarded(REST_GET(config));
export const POST = guarded(REST_POST(config));
export const DELETE = guarded(REST_DELETE(config));
export const PATCH = guarded(REST_PATCH(config));
export const PUT = guarded(REST_PUT(config));
export const OPTIONS = guarded(REST_OPTIONS(config));
