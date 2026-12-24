import type { NextConfig } from "next";
import { previewServerActionOrigins } from "../../scripts/preview-host";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    authInterrupts: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  reactCompiler: true,
  transpilePackages: ["@snicol/auth", "@snicol/content", "@snicol/ui"],
};

const allowedOrigins = previewServerActionOrigins(process.env);
if (allowedOrigins) {
  nextConfig.experimental = {
    ...nextConfig.experimental,
    serverActions: { allowedOrigins: [...allowedOrigins] },
  };
}

export default nextConfig;
