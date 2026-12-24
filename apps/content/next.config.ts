import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";
import { previewServerActionOrigins } from "../../scripts/preview-host";

const privateHeaders = [
  { key: "Cache-Control", value: "private, no-store" },
  { key: "X-Robots-Tag", value: "noindex" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    authInterrupts: true,
  },
  assetPrefix: "/content-static",
  async headers() {
    return ["/notes", "/notes/:path*", "/journal", "/journal/:path*"].map((source) => ({
      headers: privateHeaders,
      source,
    }));
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  reactCompiler: true,
  transpilePackages: ["@snicol/auth", "@snicol/ui"],
};

const allowedOrigins = previewServerActionOrigins(process.env);
if (allowedOrigins) {
  nextConfig.experimental = {
    ...nextConfig.experimental,
    serverActions: { allowedOrigins: [...allowedOrigins] },
  };
}

// Chrome throws away the first document and requests it again when Critical-CH
// names a hint the request did not send. Accept-CH and Vary stay.
function withoutCriticalClientHint(config: NextConfig): NextConfig {
  const readHeaders = config.headers;
  return {
    ...config,
    async headers() {
      const rules = readHeaders ? await readHeaders() : [];
      return rules.map((rule) => ({
        ...rule,
        headers: rule.headers.filter((header) => header.key.toLowerCase() !== "critical-ch"),
      }));
    },
  };
}

export default withoutCriticalClientHint(withPayload(nextConfig));
