import LoginForm from "./LoginForm";

// Đọc GOOGLE_CLIENT_ID/SECRET lúc chạy (runtime) — không prerender tĩnh
// lúc build, nếu không nút Google sẽ kẹt ở trạng thái lúc build dù .env đã đổi.
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );
  return <LoginForm googleEnabled={googleEnabled} />;
}
