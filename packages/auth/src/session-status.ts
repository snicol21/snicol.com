import { readAuthConfig } from "./config";
import { sessionCookieName } from "./session";
import { readAuthSession } from "./session-lookup";

function cookieValue(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;
    if (trimmed.slice(0, separator) !== name) continue;
    const value = trimmed.slice(separator + 1);
    return value.length > 0 ? value : undefined;
  }
  return undefined;
}

export async function sessionStatusResponse(request: Request, nowMs = Date.now()): Promise<Response> {
  const config = readAuthConfig();
  const token = cookieValue(request.headers.get("cookie"), sessionCookieName);
  const signedIn =
    config.ok &&
    (await readAuthSession({
      secret: config.config.secret,
      token,
      nowMs,
    })) !== undefined;
  return Response.json(
    { signedIn },
    { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } },
  );
}
