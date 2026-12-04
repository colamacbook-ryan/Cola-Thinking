"use client";

import { authClient } from "@/lib/auth-client";

/**
 * Nút đăng nhập/đăng ký bằng Google — dùng chung cho /login và /register
 * để hai trang không lệch nhau về luồng OAuth.
 *
 * - callbackURL: user đã có tài khoản (hoặc vừa liên kết) → /dashboard.
 * - newUserCallbackURL: user Google mới toanh → /onboarding/phone để
 *   nhập SĐT lần đầu (guard server-side ở layout vẫn chặn nếu đóng tab
 *   giữa chừng — không dựa vào callback này để ép nhập SĐT).
 * - errorCallbackURL: lỗi OAuth về /login, banner ở đó hiện thông báo
 *   từ allowlist (xem src/lib/auth-errors.ts).
 */
export default function GoogleSignInButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() =>
        authClient.signIn.social({
          provider: "google",
          callbackURL: "/dashboard",
          newUserCallbackURL: "/onboarding/phone",
          errorCallbackURL: "/login",
        })
      }
      className="w-full rounded-lg border border-zinc-300 bg-white py-2.5 font-medium hover:bg-zinc-100"
    >
      {label}
    </button>
  );
}
