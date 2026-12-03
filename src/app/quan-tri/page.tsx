export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import AdminUserList from "./AdminUserList";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/dang-nhap");
  if (!user.phone) redirect("/nhap-sdt");
  if (user.role !== "admin") redirect("/bang-dieu-khien");

  const rows = await db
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
    .orderBy(asc(users.createdAt));

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/bang-dieu-khien" className="text-sm text-zinc-600 underline">
        ← Về bảng điều khiển
      </Link>
      <h1 className="mt-3 text-2xl font-bold">Quản trị người dùng</h1>
      <p className="mt-1 text-sm text-zinc-600">
        {rows.length} tài khoản. Chỉ admin vào được trang này.
      </p>
      <div className="mt-6">
        <AdminUserList
          selfId={user.id}
          initialUsers={rows.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))}
        />
      </div>
    </main>
  );
}
