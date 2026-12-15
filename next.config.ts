import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page here shows live, per-user data from MongoDB, so pages render on each request
  // (cacheComponents is left off on purpose).
  turbopack: {
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
