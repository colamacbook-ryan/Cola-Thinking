import { redirect } from "next/navigation";
import { getSessionUserFresh } from "@/lib/session";

/**
 * Guard server-side cho mọi trang /dashboard/*: kiểm tra session trực
 * tiếp từ DB (bỏ qua cookie cache). Chưa đăng nhập → /login; chưa nhập
 * SĐT → /onboarding/phone. Không dựa vào newUserCallbackURL của Google
 * để ép nhập SĐT — user đóng tab giữa chừng rồi vào lại vẫn bị chặn.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserFresh();
  if (!user) redirect("/login");
  if (!user.phone) redirect("/onboarding/phone");
  return <>{children}</>;
}
