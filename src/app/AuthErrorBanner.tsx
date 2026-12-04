"use client";

import { useSearchParams } from "next/navigation";

/**
 * Banner lỗi đăng nhập bằng Google: BetterAuth trả lỗi OAuth về trang chủ
 * (mặc định) dạng `/?error=<ma_loi>` mà không có nội dung gì — người dùng
 * chỉ thấy mình bị văng về trang chủ. Banner này đọc `?error=` và hiện
 * thông báo dễ hiểu. Dùng chung cho trang chủ, /login và /register.
 * Bọc trong <Suspense> ở phía server component khi dùng (quy tắc của
 * useSearchParams trong App Router).
 */
const MESSAGES: Record<string, string> = {
  account_not_linked:
    "Tài khoản Google này chưa liên kết với tài khoản Cola-Thinking. Vui lòng đăng nhập bằng email/mật khẩu rồi thử lại.",
  unable_to_link_account:
    "Không liên kết được tài khoản Google. Vui lòng thử lại hoặc đăng nhập bằng email/mật khẩu.",
  account_already_linked_to_different_user:
    "Tài khoản Google này đã liên kết với một tài khoản khác.",
  email_not_verified:
    "Google chưa xác minh email này. Vui lòng xác minh email trên Google rồi thử lại.",
  email_not_found:
    "Google không trả về email cho tài khoản này. Vui lòng thử lại.",
  access_denied: "Bạn đã hủy đăng nhập bằng Google.",
};

export default function AuthErrorBanner() {
  const params = useSearchParams();
  const error = params.get("error");
  if (!error) return null;
  const message =
    MESSAGES[error] ??
    "Đăng nhập bằng Google không thành công, vui lòng thử lại.";
  return (
    <p
      role="alert"
      className="mx-auto mb-4 w-full max-w-xl rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      {message}
    </p>
  );
}
