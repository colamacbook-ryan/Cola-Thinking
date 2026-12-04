export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import ProjectList from "./ProjectList";
import SignOutButton from "./SignOutButton";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.phone) redirect("/onboarding/phone");

  const rows =
    user.role === "admin"
      ? await db.select().from(projects).orderBy(desc(projects.updatedAt))
      : await db
          .select()
          .from(projects)
          .where(eq(projects.ownerId, user.id))
          .orderBy(desc(projects.updatedAt));

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dự án của bạn</h1>
          <p className="text-sm text-zinc-600">
            {user.role === "admin"
              ? "Bạn là admin — thấy mọi dự án."
              : "Mỗi dự án lưu sơ đồ riêng."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {user.role === "admin" && (
            <Link
              href="/admin"
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-100"
            >
              Quản trị
            </Link>
          )}
          <SignOutButton />
        </div>
      </header>
      <div className="mt-6">
        <ProjectList
          isAdmin={user.role === "admin"}
          initialProjects={rows.map((p) => ({
            id: p.id,
            name: p.name,
            ownerId: p.ownerId,
            updatedAt: p.updatedAt.toISOString(),
          }))}
        />
      </div>
    </main>
  );
}
