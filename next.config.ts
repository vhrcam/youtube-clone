import type { NextConfig } from "next";

// Room for an A/B test with three 50 MB thumbnails.
const BIGGEST_FORM = "160mb";

const nextConfig: NextConfig = {
  cacheComponents: true,
  devIndicators: false,
  partialPrefetching: true,
  images: { unoptimized: true },
  serverExternalPackages: ["sharp"],
  experimental: {
    serverActions: { bodySizeLimit: BIGGEST_FORM },
    proxyClientMaxBodySize: BIGGEST_FORM,
    // Server Fast Refresh kept old copies of edited lib files until a restart.
    turbopackServerFastRefresh: false,
  },
  redirects: async () =>
    Object.entries({
      "/verify": "/verify_phone_number",
      "/features": "/studio?settings=features",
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
