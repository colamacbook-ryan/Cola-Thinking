import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Không bật cacheComponents: các trang dashboard/dự án đọc session + DB
  // theo từng request (force-dynamic), không prerender tĩnh.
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
