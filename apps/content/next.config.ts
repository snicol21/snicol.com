import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";
import { previewServerActionOrigins } from "../../scripts/preview-host";

const privateHeaders = [
  { key: "Cache-Control", value: "private, no-store" },
  { key: "X-Robots-Tag", value: "noindex" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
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
  nextConfig.experimental = { serverActions: { allowedOrigins: [...allowedOrigins] } };
}

export default withPayload(nextConfig);
