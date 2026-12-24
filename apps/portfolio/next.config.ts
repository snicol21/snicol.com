import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  basePath: "/portfolio",
  images: {
    formats: ["image/avif", "image/webp"],
  },
  reactCompiler: true,
  transpilePackages: ["@snicol/auth", "@snicol/ui"],
};

export default nextConfig;
