import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUserFresh } from "@/lib/session";
import AppShell from "@/components/AppShell";

/**
 * Guard server-side cho mọi trang /admin/*: kiểm tra session trực tiếp
 * từ DB (bỏ qua cookie cache). Chưa đăng nhập → /login; chưa nhập SĐT
 * → /onboarding/phone; không phải admin → /dashboard.
 * Đồng thời bọc AppShell (sidebar + user ở đáy) cho mọi trang con.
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
  const rows = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  const profile = rows[0] ?? { name: "Người dùng", email: "" };
  return (
    <AppShell user={{ ...profile, role: user.role }} active="admin">
      {children}
    </AppShell>
  );
}
