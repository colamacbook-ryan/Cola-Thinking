import Link from "next/link";
import type { ReactNode } from "react";
import { Logo, cx } from "./ui";
import SignOutButton from "@/app/dashboard/SignOutButton";

/**
 * App shell cho /dashboard và /admin (học Linear/Notion):
 * sidebar 240px, nền tối hơn 1 nấc, nav rõ ràng, user ở đáy sidebar.
 * Nội dung tràn hết chiều rộng vùng chứa — không max-width hẹp.
 * Mobile: sidebar ẩn, thay bằng topbar gọn.
 */
export default function AppShell({
  user,
  active,
  children,
}: {
  user: { name: string; email: string; role: string };
  active: "projects" | "admin";
  children: ReactNode;
}) {
  const initial = user.name.trim().charAt(0).toUpperCase() || "C";
  const navCls = (isActive: boolean) =>
    cx(
      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors duration-150",
      isActive
        ? "bg-surface font-medium text-ink shadow-none ring-1 ring-line"
        : "text-ink-2 hover:bg-hover hover:text-ink",
    );

  return (
    <div className="min-h-dvh bg-canvas">
      {/* Topbar mobile */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-surface px-4 md:hidden">
        <Link href="/dashboard" aria-label="Cola-Thinking — về bảng điều khiển">
          <Logo />
        </Link>
        <nav className="ml-auto flex items-center gap-1 text-sm">
          <Link
            href="/dashboard"
            className={cx("rounded-lg px-2.5 py-1.5", active === "projects" ? "bg-hover font-medium" : "text-ink-2")}
          >
            Dự án
          </Link>
          {user.role === "admin" && (
            <Link
              href="/admin"
              className={cx("rounded-lg px-2.5 py-1.5", active === "admin" ? "bg-hover font-medium" : "text-ink-2")}
            >
              Quản trị
            </Link>
          )}
          <SignOutButton compact />
        </nav>
      </header>

      <div className="flex">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-sidebar md:flex">
          <div className="flex h-14 items-center border-b border-line px-4">
            <Link href="/dashboard" aria-label="Cola-Thinking — về bảng điều khiển">
              <Logo />
            </Link>
          </div>
          <nav className="flex flex-col gap-0.5 p-3">
            <span className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
              Điều hướng
            </span>
            <Link href="/dashboard" className={navCls(active === "projects")}>
              <span aria-hidden="true">▦</span> Dự án
            </Link>
            {user.role === "admin" && (
              <Link href="/admin" className={navCls(active === "admin")}>
                <span aria-hidden="true">⚙</span> Quản trị
              </Link>
            )}
          </nav>
          <div className="mt-auto border-t border-line p-3">
            <div className="flex items-center gap-2.5 px-1 py-1">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">
                {initial}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{user.name}</span>
                <span className="block truncate text-xs text-ink-2">{user.email}</span>
              </span>
              {user.role === "admin" && (
                <span className="shrink-0 rounded-full bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-ink">
                  ADMIN
                </span>
              )}
            </div>
            <div className="mt-2">
              <SignOutButton />
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
