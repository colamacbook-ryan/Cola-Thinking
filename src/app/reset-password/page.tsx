import { Suspense } from "react";
import ResetPasswordForm from "./ResetPasswordForm";

export const metadata = {
  title: "Đặt lại mật khẩu — Cola-Thinking",
  description: "Đặt mật khẩu mới cho tài khoản Cola-Thinking bằng link trong email.",
};

export default function ResetPasswordPage() {
  // Suspense: ResetPasswordForm đọc ?token= qua useSearchParams.
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
