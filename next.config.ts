import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Redirect 301 từ URL tiếng Việt cũ sang URL tiếng Anh mới (Ryan 04/12:
  // route dùng tiếng Anh, giao diện hiển thị vẫn tiếng Việt).
  async redirects() {
    return [
      { source: "/dang-nhap", destination: "/login", permanent: true },
      { source: "/dang-ky", destination: "/register", permanent: true },
      { source: "/bang-dieu-khien", destination: "/dashboard", permanent: true },
      { source: "/nhap-sdt", destination: "/onboarding/phone", permanent: true },
      { source: "/phone", destination: "/onboarding/phone", permanent: true },
      { source: "/quan-tri", destination: "/admin", permanent: true },
      { source: "/du-an/:id", destination: "/project/:id", permanent: true },
    ];
  },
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
