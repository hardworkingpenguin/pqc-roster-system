import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Authenticated screens must render with the current session.
  cacheComponents: false,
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
