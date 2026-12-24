const productionHost = "snicol.com";

export type RelyingParty = {
  readonly rpID: string;
  readonly origin: string;
  readonly rpName: "snicol.com";
};

function firstHeader(value: string | null): string | undefined {
  const first = value?.split(",")[0]?.trim();
  return first && first.length > 0 ? first : undefined;
}

function hostnameOf(host: string): string {
  return host.replace(/:\d+$/, "").replace(/\.$/, "").toLowerCase();
}

function originFor(protocol: string, host: string): string {
  return `${protocol}://${host}`;
}

/**
 * Passkeys bind to the public site host. Production is always `snicol.com`.
 * Preview uses the forwarded `*.vercel.app` host. Local development uses
 * `localhost` or `127.0.0.1`.
 */
export function relyingPartyFromRequest(request: Request, env: NodeJS.ProcessEnv = process.env): RelyingParty {
  if (env.VERCEL_ENV === "production") {
    return { rpID: productionHost, origin: `https://${productionHost}`, rpName: "snicol.com" };
  }

  const url = new URL(request.url);
  const forwardedHost = firstHeader(request.headers.get("x-forwarded-host"));
  const host = forwardedHost ?? firstHeader(request.headers.get("host")) ?? url.host;
  const hostname = hostnameOf(host);
  const forwardedProto = firstHeader(request.headers.get("x-forwarded-proto"));
  const protocol = forwardedProto === "http" || forwardedProto === "https" ? forwardedProto : url.protocol.replace(":", "");

  if (hostname === productionHost || hostname === `www.${productionHost}`) {
    return { rpID: productionHost, origin: `https://${productionHost}`, rpName: "snicol.com" };
  }
  if (hostname.endsWith(".vercel.app")) {
    return { rpID: hostname, origin: `https://${hostname}`, rpName: "snicol.com" };
  }
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return { rpID: hostname, origin: originFor(protocol === "https" ? "https" : "http", host), rpName: "snicol.com" };
  }
  return { rpID: hostname, origin: originFor(protocol === "http" ? "http" : "https", host), rpName: "snicol.com" };
}
