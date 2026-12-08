import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.BEACHFLAG_E2E === "1" ? ".next-e2e" : ".next",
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
