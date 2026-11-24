import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  assetPrefix: "/content-static",
  images: {
    formats: ["image/avif", "image/webp"],
  },
  reactCompiler: true,
  transpilePackages: ["@snicol/auth", "@snicol/ui"],
};

export default withPayload(nextConfig);
