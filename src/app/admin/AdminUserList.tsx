"use client";

import { useState } from "react";
import { Badge, btnSecondary, btnSm, cx, inputCls } from "@/components/ui";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  phoneVerified: boolean;
  role: string;
  createdAt: string;
}

export default function AdminUserList({ initialUsers, selfId }: { initialUsers: AdminUserRow[]; selfId: string }) {
  const [users, setUsers] = useState(initialUsers);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "user">("all");
  const [error, setError] = useState("");

  const filtered = users.filter((u) => {
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    return matchQuery && matchRole;
  });
  // Link đặt lại vừa cấp cho 1 user — hiện 1 lần duy nhất, admin tự
  // chuyển cho user qua kênh riêng tư (link hết hạn sau 1 giờ, dùng 1 lần).
  const [resetLink, setResetLink] = useState<{ email: string; url: string; emailed: boolean } | null>(null);
  const [resetBusyId, setResetBusyId] = useState<string | null>(null);

  async function resetPassword(userId: string, email: string) {
    setError("");
    setResetLink(null);
    setResetBusyId(userId);
    try {
      const res = await fetch("/api/admin/users/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        resetUrl?: string;
        emailed?: boolean;
      };
      if (!res.ok) {
        setError(data.error ?? "Không cấp được link đặt lại.");
        return;
      }
      if (data.resetUrl) {
        setResetLink({ email, url: data.resetUrl, emailed: data.emailed ?? false });
      }
    } finally {
      setResetBusyId(null);
    }
  }

  async function setRole(userId: string, role: "admin" | "user") {
    setError("");
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Không đổi được vai trò.");
      return;
    }
    setUsers(users.map((u) => (u.id === userId ? { ...u, role } : u)));
  }

  return (
    <div>
      {/* Tìm kiếm + lọc theo vai trò */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true">
            ⌕
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên hoặc email…"
            aria-label="Tìm người dùng"
            className={cx(inputCls, "pl-9")}
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as "all" | "admin" | "user")}
          aria-label="Lọc theo vai trò"
          className={cx(inputCls, "sm:w-40")}
        >
          <option value="all">Mọi vai trò</option>
          <option value="admin">Admin</option>
          <option value="user">User</option>
        </select>
        <span className="text-sm text-ink-2">
          {filtered.length}/{users.length} tài khoản
        </span>
      </div>

      {error && <p className="mb-3 text-sm text-danger">{error}</p>}
      {resetLink && (
        <div className="mb-4 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">
          <p className="font-medium">
            Link đặt lại mật khẩu cho {resetLink.email} (hiện 1 lần — hết hạn
            sau 1 giờ, chỉ dùng 1 lần):
          </p>
          <p className="mt-1 break-all font-mono text-xs">{resetLink.url}</p>
          <p className="mt-2 text-ink-2">
            {resetLink.emailed
              ? "Đã gửi link này qua email cho user."
              : "Chưa gửi được email (SMTP chưa cấu hình) — hãy chuyển link trên cho user qua kênh riêng tư."}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(resetLink.url)}
              className={cx(btnSecondary, btnSm)}
            >
              Sao chép link
            </button>
            <button
              type="button"
              onClick={() => setResetLink(null)}
              className={cx(btnSecondary, btnSm)}
            >
              Ẩn đi
            </button>
          </div>
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-line bg-sidebar">
            <tr>
              <th className="px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink-3">Tên</th>
              <th className="px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink-3">Email</th>
              <th className="px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink-3">SĐT</th>
              <th className="px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink-3">Vai trò</th>
              <th className="px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink-3">Ngày tạo</th>
              <th className="px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink-3">Mật khẩu</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-b border-line last:border-0 hover:bg-hover/60">
                <td className="px-3 py-2.5 font-medium">
                  {u.name}{" "}
                  {u.id === selfId && <Badge tone="accent">bạn</Badge>}
                </td>
                <td className="px-3 py-2.5">{u.email}</td>
                <td className="px-3 py-2.5">
                  {u.phone ?? "—"}
                  {u.phone && (u.phoneVerified ? " ✓" : " (chưa xác thực)")}
                </td>
                <td className="px-3 py-2.5">
                  <select
                    value={u.role}
                    disabled={u.id === selfId}
                    onChange={(e) => setRole(u.id, e.target.value as "admin" | "user")}
                    className="rounded-lg border border-line bg-surface px-2 py-1 text-sm disabled:opacity-50"
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                <td className="px-3 py-2.5 text-ink-2">
                  {new Date(u.createdAt).toLocaleDateString("vi-VN")}
                </td>
                <td className="px-3 py-2.5">
                  <button
                    type="button"
                    disabled={resetBusyId === u.id}
                    onClick={() => resetPassword(u.id, u.email)}
                    className={cx(btnSecondary, btnSm)}
                  >
                    {resetBusyId === u.id ? "Đang cấp…" : "Đặt lại mật khẩu"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-ink-2">
            Không tìm thấy tài khoản nào khớp.
          </p>
        )}
      </div>
    </div>
  );
}
