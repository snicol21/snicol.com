import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  reactCompiler: true,
  transpilePackages: ["@snicol/auth", "@snicol/ui"],
};

export default nextConfig;
