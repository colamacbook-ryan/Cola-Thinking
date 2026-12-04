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
      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b bg-zinc-50">
            <tr>
              <th className="px-3 py-2">Tên</th>
              <th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">SĐT</th>
              <th className="px-3 py-2">Vai trò</th>
              <th className="px-3 py-2">Ngày tạo</th>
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
