import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/portfolio",
  reactCompiler: true,
  transpilePackages: ["@snicol/ui"],
};

export default nextConfig;
