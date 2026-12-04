"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export interface ProjectRow {
  id: string;
  name: string;
  ownerId: string;
  updatedAt: string;
}

export default function ProjectList({
  initialProjects,
  isAdmin,
}: {
  initialProjects: ProjectRow[];
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [projects, setProjects] = useState(initialProjects);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim() }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Không tạo được dự án.");
      return;
    }
    const row = (await res.json()) as ProjectRow;
    setProjects([row, ...projects]);
    setNewName("");
    router.refresh();
  }

  async function renameProject(id: string, current: string) {
    const name = window.prompt("Đổi tên dự án:", current);
    if (!name || name.trim() === current) return;
    const res = await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (res.ok) {
      setProjects(projects.map((p) => (p.id === id ? { ...p, name: name.trim() } : p)));
    }
  }

  async function deleteProject(id: string, name: string) {
    if (!window.confirm(`Xóa dự án "${name}"? Toàn bộ node và dây sẽ mất.`)) return;
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.ok) setProjects(projects.filter((p) => p.id !== id));
  }

  return (
    <div>
      <form onSubmit={createProject} className="flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Tên dự án mới…"
          className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2"
        />
        <button
          type="submit"
          disabled={busy || !newName.trim()}
          className="shrink-0 rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          Tạo dự án
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {projects.length === 0 ? (
        <p className="mt-8 rounded-lg border bg-white p-6 text-center text-zinc-600">
          Chưa có dự án nào — tạo dự án đầu tiên ở trên.
        </p>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id} className="rounded-lg border bg-white p-4">
              <Link href={`/project/${p.id}`} className="block">
                <span className="font-medium hover:underline">{p.name}</span>
                <span className="mt-1 block text-xs text-zinc-500">
                  Cập nhật: {new Date(p.updatedAt).toLocaleString("vi-VN")}
                  {isAdmin && ` · chủ: ${p.ownerId.slice(0, 8)}…`}
                </span>
              </Link>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => renameProject(p.id, p.name)}
                  className="rounded border border-zinc-300 px-2 py-1 text-xs hover:bg-zinc-100"
                >
                  Đổi tên
                </button>
                <button
                  onClick={() => deleteProject(p.id, p.name)}
                  className="rounded border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                >
                  Xóa
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
