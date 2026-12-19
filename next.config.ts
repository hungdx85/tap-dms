import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the project's AGENTS.md under manual control.
  agentRules: false,
  experimental: { agentUpgrade: false },
  outputFileTracingIncludes: { "/auth/documents/**": ["./docs/approved/*.pdf"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
