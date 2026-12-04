import { Suspense } from "react";
import RegisterForm from "./RegisterForm";

// Đọc GOOGLE_CLIENT_ID/SECRET lúc chạy (runtime) — không prerender tĩnh
// lúc build, nếu không nút Google sẽ kẹt ở trạng thái lúc build dù .env đã đổi.
export const dynamic = "force-dynamic";

export default function RegisterPage() {
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );
  // Suspense: RegisterForm đọc ?error= qua useSearchParams (banner lỗi Google).
  return (
    <Suspense>
      <RegisterForm googleEnabled={googleEnabled} />
    </Suspense>
  );
}
