"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getNodeType } from "@/lib/node-types";
import type { ArchTemplate } from "@/lib/templates";
import TemplateGallery from "@/components/canvas/TemplateGallery";
import {
  EmptyState,
  btnPrimary,
  btnSecondary,
  btnSm,
  cardCls,
  cx,
  inputCls,
} from "@/components/ui";

export interface ProjectPreviewNode {
  id: string;
  type: string;
  x: number;
  y: number;
}

export interface ProjectPreview {
  nodes: ProjectPreviewNode[];
  edges: { source: string; target: string }[];
}

export interface ProjectRow {
  id: string;
  name: string;
  ownerId: string;
  updatedAt: string;
  preview: ProjectPreview;
}

/**
 * Thumbnail mini-mindmap vẽ từ dữ liệu graph thật: node là chấm màu theo
 * loại, dây là đường nối. Tối đa 12 node để thumbnail gọn.
 */
function ProjectThumbnail({ preview }: { preview: ProjectPreview }) {
  const W = 200;
  const H = 112;
  const PAD = 14;
  const shown = preview.nodes.slice(0, 12);
  const pos = useMemo(() => {
    if (shown.length === 0) return new Map<string, { x: number; y: number }>();
    const xs = shown.map((n) => n.x);
    const ys = shown.map((n) => n.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(maxX - minX, 1);
    const spanY = Math.max(maxY - minY, 1);
    return new Map(
      shown.map((n) => [
        n.id,
        {
          x: PAD + ((n.x - minX) / spanX) * (W - PAD * 2),
          y: PAD + ((n.y - minY) / spanY) * (H - PAD * 2),
        },
      ]),
    );
  }, [shown]);

  if (shown.length === 0) {
    return (
      <div className="flex h-28 items-center justify-center bg-dots text-xs text-ink-3">
        Sơ đồ trống — mở ra để vẽ
      </div>
    );
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full bg-canvas" aria-hidden="true">
      {preview.edges.map((e, i) => {
        const a = pos.get(e.source);
        const b = pos.get(e.target);
        if (!a || !b) return null;
        return (
          <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#d4d4d8" strokeWidth="1.5" />
        );
      })}
      {shown.map((n) => {
        const p = pos.get(n.id)!;
        return (
          <g key={n.id}>
            <circle cx={p.x} cy={p.y} r="7" fill={getNodeType(n.type).color} />
            <circle cx={p.x} cy={p.y} r="7" fill="none" stroke="#ffffff" strokeWidth="1.5" />
          </g>
        );
      })}
    </svg>
  );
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
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showTemplates, setShowTemplates] = useState(false);
  const [templateBusy, setTemplateBusy] = useState<string | null>(null);

  const filtered = projects.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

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
    setProjects([{ ...row, preview: { nodes: [], edges: [] } }, ...projects]);
    setNewName("");
    router.refresh();
  }

  async function createFromTemplate(template: ArchTemplate) {
    setTemplateBusy(template.key);
    setError("");
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim() || template.name, template: template.key }),
    });
    if (!res.ok) {
      setTemplateBusy(null);
      setShowTemplates(false);
      setError("Không tạo được dự án từ mẫu.");
      return;
    }
    const row = (await res.json()) as ProjectRow;
    router.push(`/project/${row.id}`);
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
      {/* Tìm kiếm + tạo mới */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true">
            ⌕
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm dự án…"
            aria-label="Tìm dự án"
            className={cx(inputCls, "pl-9")}
          />
        </div>
        <form onSubmit={createProject} className="flex min-w-0 flex-1 gap-2 sm:justify-end">
          <input
            id="new-project-name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Tên dự án mới…"
            aria-label="Tên dự án mới"
            className={cx(inputCls, "sm:max-w-64")}
          />
          <button type="submit" disabled={busy || !newName.trim()} className={btnPrimary}>
            ＋ Dự án mới
          </button>
          <button type="button" onClick={() => setShowTemplates(true)} className={btnSecondary}>
            🧩 Từ mẫu
          </button>
        </form>
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      {showTemplates && (
        <TemplateGallery
          title="Tạo dự án từ mẫu"
          actionLabel="Tạo dự án"
          busyKey={templateBusy}
          onPick={createFromTemplate}
          onClose={() => {
            if (!templateBusy) setShowTemplates(false);
          }}
        />
      )}

      {projects.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon="▦"
            title="Chưa có dự án nào — bắt đầu từ một mẫu (AI agent, kinh doanh, sự kiện, giáo dục, phim…) hoặc tạo dự án trống."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className={btnPrimary} onClick={() => setShowTemplates(true)}>
                  🧩 Chọn mẫu
                </button>
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={() => document.getElementById("new-project-name")?.focus()}
                >
                  ＋ Dự án trống
                </button>
              </div>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <p className={cx(cardCls, "mt-6 px-6 py-10 text-center text-sm text-ink-2")}>
          Không tìm thấy dự án nào khớp “{query}”.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <li key={p.id} className={cx(cardCls, "overflow-hidden transition-colors duration-150 hover:border-line-strong")}>
              <Link href={`/project/${p.id}`} className="block">
                <ProjectThumbnail preview={p.preview} />
                <span className="block px-4 pt-3 font-medium hover:text-accent-ink">
                  {p.name}
                </span>
                <span className="mt-1 block px-4 pb-3 text-xs text-ink-2">
                  {p.preview.nodes.length} node · {p.preview.edges.length} dây ·{" "}
                  {new Date(p.updatedAt).toLocaleDateString("vi-VN")}
                  {isAdmin && ` · chủ: ${p.ownerId.slice(0, 8)}…`}
                </span>
              </Link>
              <div className="flex gap-2 border-t border-line px-4 py-2.5">
                <button
                  onClick={() => renameProject(p.id, p.name)}
                  className={cx(btnSecondary, btnSm)}
                >
                  Đổi tên
                </button>
                <button
                  onClick={() => deleteProject(p.id, p.name)}
                  className="rounded-lg border border-danger/30 px-2.5 py-1.5 text-xs font-medium text-danger transition-colors duration-150 hover:bg-danger-soft"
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
