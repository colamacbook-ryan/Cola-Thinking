import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUserFresh } from "@/lib/session";
import AppShell from "@/components/AppShell";

/**
 * Guard server-side cho mọi trang /dashboard/*: kiểm tra session trực
 * tiếp từ DB (bỏ qua cookie cache). Chưa đăng nhập → /login; chưa nhập
 * SĐT → /onboarding/phone. Không dựa vào newUserCallbackURL của Google
 * để ép nhập SĐT — user đóng tab giữa chừng rồi vào lại vẫn bị chặn.
 * Đồng thời bọc AppShell (sidebar + user ở đáy) cho mọi trang con.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserFresh();
  if (!user) redirect("/login");
  if (!user.phone) redirect("/onboarding/phone");
  const rows = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  const profile = rows[0] ?? { name: "Người dùng", email: "" };
  return (
    <AppShell user={{ ...profile, role: user.role }} active="projects">
      {children}
    </AppShell>
  );
}
