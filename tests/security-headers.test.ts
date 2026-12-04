/**
 * Test security headers (nhóm P0) — đọc thẳng next.config.ts và kiểm tra
 * headers() trả về đúng bộ header, CSP cho phép Google OAuth chạy.
 */
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("security headers", () => {
  it("next.config.ts tắt X-Powered-By", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("headers() trả đủ HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy", async () => {
    expect(nextConfig.headers).toBeDefined();
    const routes = await nextConfig.headers!();
    expect(routes.length).toBeGreaterThan(0);
    const all = routes.find((r) => r.source === "/:path*");
    expect(all).toBeDefined();
    const headers = new Map(all!.headers.map((h) => [h.key, h.value]));

    const hsts = headers.get("Strict-Transport-Security") ?? "";
    expect(hsts).toContain("max-age=63072000");
    expect(hsts).toContain("includeSubDomains");

    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );

    const csp = headers.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    // Google OAuth + ảnh đại diện Google phải chạy được qua CSP.
    expect(csp).toContain("https://accounts.google.com");
    expect(csp).toContain("https://lh3.googleusercontent.com");
    // Xuất PNG dùng blob:/data:.
    expect(csp).toContain("blob:");
    expect(csp).toContain("data:");
  });
});
