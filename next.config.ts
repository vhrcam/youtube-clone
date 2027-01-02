import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  devIndicators: false,
  partialPrefetching: true,
  images: { unoptimized: true },
  serverExternalPackages: ["sharp"],
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
    // Server Fast Refresh kept old copies of edited lib files until a restart.
    turbopackServerFastRefresh: false,
  },
  redirects: async () =>
    Object.entries({
      "/handle": "/studio/customization",
      "/audiolibrary": "/studio/music",
      "/upload": "/studio/content?upload=1",
      "/my_videos": "/studio/content",
      "/dashboard": "/studio",
      "/analytics": "/studio/analytics",
      "/comments": "/studio/comments",
      "/live_dashboard": "/studio/live",
      "/create_channel": "/channel_switcher",
      "/c/:name": "/@:name",
      "/c/:name/:tab": "/@:name/:tab",
      "/user/:name": "/@:name",
      "/user/:name/:tab": "/@:name/:tab",
    }).map(([source, destination]) => ({ source, destination, permanent: false })),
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
