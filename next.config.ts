import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ẩn header X-Powered-By: Next.js (giảm lộ thông tin stack).
  poweredByHeader: false,
  // Security headers (nhóm P0, 04/12/2026) — ĐÂY LÀ NƠI DUY NHẤT đặt
  // header bảo mật. Nginx vhost mm.genos.top KHÔNG đặt header nào (đã
  // kiểm 04/12: vhost không có add_header) nên không sợ trùng/mâu thuẫn.
  // CSP: app không dùng font/ảnh/script ngoài — chỉ có 'self', ảnh đại
  // diện Google (lh3.googleusercontent.com), blob:/data: cho xuất PNG,
  // và accounts.google.com cho luồng OAuth. Next.js cần 'unsafe-inline'
  // cho script/style inline của chính nó (không dùng nonce ở giai đoạn này).
  async headers() {
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://lh3.googleusercontent.com",
      "font-src 'self' data:",
      "connect-src 'self' https://accounts.google.com",
      "form-action 'self' https://accounts.google.com",
      "frame-ancestors 'none'",
      "frame-src 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "upgrade-insecure-requests",
    ].join("; ");
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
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
