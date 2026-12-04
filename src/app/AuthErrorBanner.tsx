"use client";

import { useSearchParams } from "next/navigation";
import { getAuthErrorMessage } from "@/lib/auth-errors";

/**
 * Banner lỗi đăng nhập bằng Google: BetterAuth trả lỗi OAuth về
 * /login (errorCallbackURL của nút Google) dạng `?error=<ma_loi>`.
 * Banner đọc `?error=` và hiện thông báo từ allowlist trong
 * src/lib/auth-errors.ts — không render trực tiếp chuỗi URL.
 * Dùng cho /login và /register. Trang chủ không dùng banner này nữa;
 * lỗi OAuth tập trung về /auth/error (xem onAPIError trong auth.ts).
 * Bọc trong <Suspense> ở phía server component khi dùng (quy tắc của
 * useSearchParams trong App Router).
 */
export default function AuthErrorBanner() {
  const params = useSearchParams();
  const error = params.get("error");
  if (!error) return null;
  return (
    <p
      role="alert"
      className="mb-4 w-full rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger"
    >
      {getAuthErrorMessage(error)}
    </p>
  );
}
