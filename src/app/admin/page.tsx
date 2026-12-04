export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { asc, count, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { projects, users } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import AdminUserList from "./AdminUserList";
import { cardCls, cx } from "@/components/ui";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.phone) redirect("/onboarding/phone");
  if (user.role !== "admin") redirect("/dashboard");

  const [rows, userCount, projectCount, newUsers] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        phoneVerified: users.phoneVerified,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(asc(users.createdAt)),
    db.select({ n: count() }).from(users).then((r) => r[0]?.n ?? 0),
    db.select({ n: count() }).from(projects).then((r) => r[0]?.n ?? 0),
    db
      .select({ n: count() })
      .from(users)
      .where(gte(users.createdAt, sql`now() - interval '7 days'`))
      .then((r) => r[0]?.n ?? 0),
  ]);

  const stats = [
    { label: "Tổng người dùng", value: userCount },
    { label: "Tổng dự án", value: projectCount },
    { label: "Người dùng mới (7 ngày)", value: newUsers },
  ];

  return (
    <div className="px-4 py-6 sm:px-8 sm:py-8">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Quản trị người dùng</h1>
        <p className="mt-1 text-sm text-ink-2">
          {rows.length} tài khoản. Chỉ admin vào được trang này.
        </p>
      </header>

      <div className="mt-6 grid grid-cols-3 gap-4">
        {stats.map((s) => (
          <div key={s.label} className={cx(cardCls, "px-4 py-4")}>
            <p className="text-2xl font-semibold tracking-tight">{s.value}</p>
            <p className="mt-1 text-xs text-ink-2">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <AdminUserList
          selfId={user.id}
          initialUsers={rows.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))}
        />
      </div>
    </div>
  );
}
