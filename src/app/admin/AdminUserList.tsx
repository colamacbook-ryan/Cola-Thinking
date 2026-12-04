"use client";

import { useState } from "react";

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
  const [error, setError] = useState("");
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
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {resetLink && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
          <p className="font-medium">
            Link đặt lại mật khẩu cho {resetLink.email} (hiện 1 lần — hết hạn
            sau 1 giờ, chỉ dùng 1 lần):
          </p>
          <p className="mt-1 break-all font-mono text-xs">{resetLink.url}</p>
          <p className="mt-2 text-zinc-600">
            {resetLink.emailed
              ? "Đã gửi link này qua email cho user."
              : "Chưa gửi được email (SMTP chưa cấu hình) — hãy chuyển link trên cho user qua kênh riêng tư."}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(resetLink.url)}
              className="rounded border border-zinc-300 bg-white px-3 py-1 text-xs font-medium hover:bg-zinc-100"
            >
              Sao chép link
            </button>
            <button
              type="button"
              onClick={() => setResetLink(null)}
              className="rounded border border-zinc-300 bg-white px-3 py-1 text-xs font-medium hover:bg-zinc-100"
            >
              Ẩn đi
            </button>
          </div>
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b bg-zinc-50">
            <tr>
              <th className="px-3 py-2">Tên</th>
              <th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">SĐT</th>
              <th className="px-3 py-2">Vai trò</th>
              <th className="px-3 py-2">Ngày tạo</th>
              <th className="px-3 py-2">Mật khẩu</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b last:border-0">
                <td className="px-3 py-2">{u.name}</td>
                <td className="px-3 py-2">{u.email}</td>
                <td className="px-3 py-2">
                  {u.phone ?? "—"}
                  {u.phone && (u.phoneVerified ? " ✓" : " (chưa xác thực)")}
                </td>
                <td className="px-3 py-2">
                  <select
                    value={u.role}
                    disabled={u.id === selfId}
                    onChange={(e) => setRole(u.id, e.target.value as "admin" | "user")}
                    className="rounded border border-zinc-300 px-2 py-1"
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                <td className="px-3 py-2 text-zinc-500">
                  {new Date(u.createdAt).toLocaleDateString("vi-VN")}
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    disabled={resetBusyId === u.id}
                    onClick={() => resetPassword(u.id, u.email)}
                    className="rounded border border-zinc-300 px-2 py-1 text-xs font-medium hover:bg-zinc-100 disabled:opacity-50"
                  >
                    {resetBusyId === u.id ? "Đang cấp…" : "Đặt lại mật khẩu"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
