import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  outputFileTracingExcludes: {
    "/*": ["./.local/**/*", "./public/uploads/**/*", "./.env", "./.env.*"]
  },
  turbopack: {
    root: process.cwd()
  }
};

export default nextConfig;
