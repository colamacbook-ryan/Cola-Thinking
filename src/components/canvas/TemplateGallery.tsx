"use client";

/**
 * Thư viện mẫu kiến trúc AI agent — dùng ở editor (chèn vào canvas) và
 * dashboard (tạo dự án mới từ mẫu). Mỗi thẻ có ảnh thu nhỏ vẽ từ chính dữ
 * liệu mẫu (SVG), không phải ảnh tĩnh.
 */
import { useMemo } from "react";
import { TEMPLATES, type ArchTemplate } from "@/lib/templates";
import { getNodeType } from "@/lib/node-types";
import { absolutePosition } from "@/lib/graph";
import { defaultSizeOf, graphBounds } from "@/lib/canvas-ops";
import { cx } from "@/components/ui";

export function TemplateThumb({ template }: { template: ArchTemplate }) {
  const view = useMemo(() => {
    const graph = template.build();
    const byId = new Map(graph.nodes.map((n) => [n.id, n]));
    const abs = graph.nodes.map((n) => ({ n, p: absolutePosition(n, byId), s: defaultSizeOf(n) }));
    const b = graphBounds({
      nodes: abs.map(({ n, p }) => ({ ...n, parentId: null, positionX: p.x, positionY: p.y })),
      edges: [],
    }) ?? { x: 0, y: 0, width: 1, height: 1 };
    const center = new Map(abs.map(({ n, p, s }) => [n.id, { x: p.x + s.width / 2, y: p.y + s.height / 2 }]));
    return { graph, abs, b, center };
  }, [template]);
  const pad = 40;
  return (
    <svg
      viewBox={`${view.b.x - pad} ${view.b.y - pad} ${view.b.width + pad * 2} ${view.b.height + pad * 2}`}
      className="h-28 w-full"
      aria-hidden="true"
    >
      {view.abs
        .filter(({ n }) => n.type === "group")
        .map(({ n, p, s }) => (
          <rect key={n.id} x={p.x} y={p.y} width={s.width} height={s.height} rx={24} fill="#6d5ef00d" stroke="#6d5ef066" strokeWidth={6} strokeDasharray="20 14" />
        ))}
      {view.graph.edges.map((e) => {
        const a = view.center.get(e.sourceNodeId);
        const c = view.center.get(e.targetNodeId);
        if (!a || !c) return null;
        return <line key={e.id} x1={a.x} y1={a.y} x2={c.x} y2={c.y} stroke="#a1a1aa" strokeWidth={5} />;
      })}
      {view.abs
        .filter(({ n }) => n.type !== "group")
        .map(({ n, p, s }) => (
          <rect key={n.id} x={p.x} y={p.y} width={s.width} height={s.height} rx={18} fill="#fff" stroke={getNodeType(n.type).color} strokeWidth={6} />
        ))}
    </svg>
  );
}

export default function TemplateGallery({
  onPick,
  onClose,
  title = "Mẫu kiến trúc AI agent",
  actionLabel = "Chèn vào canvas",
  busyKey,
}: {
  onPick: (template: ArchTemplate) => void;
  onClose: () => void;
  title?: string;
  actionLabel?: string;
  busyKey?: string | null;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[88dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-overlay)]"
      >
        <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          <span className="text-sm text-ink-3">Điểm xuất phát để brainstorm — sửa thoải mái sau khi chèn.</span>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="ml-auto rounded-lg px-2 py-1 text-sm text-ink-2 hover:bg-hover"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>
        <div className="grid gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {TEMPLATES.map((t) => (
            <button
              key={t.key}
              type="button"
              disabled={Boolean(busyKey)}
              onClick={() => onPick(t)}
              className={cx(
                "group flex flex-col overflow-hidden rounded-xl border border-line bg-surface text-left transition-colors hover:border-accent disabled:opacity-60",
                busyKey === t.key && "border-accent",
              )}
            >
              <div className="border-b border-line bg-canvas px-2 py-1">
                <TemplateThumb template={t} />
              </div>
              <div className="flex flex-1 flex-col p-3.5">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span aria-hidden="true">{t.icon}</span>
                  {t.name}
                </p>
                <p className="mt-1 flex-1 text-[13px] leading-relaxed text-ink-2">{t.summary}</p>
                <span className="mt-3 text-xs font-medium text-accent-ink opacity-0 transition-opacity group-hover:opacity-100">
                  {busyKey === t.key ? "Đang tạo…" : `${actionLabel} →`}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
