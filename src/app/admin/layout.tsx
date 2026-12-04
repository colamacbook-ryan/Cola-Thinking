import { redirect } from "next/navigation";
import { getSessionUserFresh } from "@/lib/session";

/**
 * Guard server-side cho mọi trang /admin/*: kiểm tra session trực tiếp
 * từ DB (bỏ qua cookie cache). Chưa đăng nhập → /login; chưa nhập SĐT
 * → /onboarding/phone; không phải admin → /dashboard.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserFresh();
  if (!user) redirect("/login");
  if (!user.phone) redirect("/onboarding/phone");
  if (user.role !== "admin") redirect("/dashboard");
  return <>{children}</>;
}
