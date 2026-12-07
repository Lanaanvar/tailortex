import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/backend/api/:path*",
        destination: "https://tailortex-api-7bd6wg5vsq-el.a.run.app/api/:path*",
      },
    ];
  },
};

export default nextConfig;
