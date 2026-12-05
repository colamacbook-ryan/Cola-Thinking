"use client";

/**
 * Thư viện mẫu theo nhóm lĩnh vực (AI agent, kinh doanh, marketing, sản
 * xuất, kinh tế, giáo dục, đào tạo, sự kiện, phim, dự án) — dùng ở editor
 * (chèn vào canvas) và dashboard (tạo dự án mới từ mẫu). Ảnh thu nhỏ vẽ
 * từ chính dữ liệu mẫu (SVG), không phải ảnh tĩnh.
 */
import { useMemo, useState, type ReactNode } from "react";
import {
  TEMPLATE_CATEGORIES,
  TEMPLATES,
  estimateSize,
  getTemplateCategory,
  type ArchTemplate,
  type TemplateCategory,
} from "@/lib/templates";
import { getNodeType, normalizeSearch } from "@/lib/node-types";
import { absolutePosition } from "@/lib/graph";
import { cx } from "@/components/ui";

export function TemplateThumb({ template }: { template: ArchTemplate }) {
  const view = useMemo(() => {
    const graph = template.build();
    const byId = new Map(graph.nodes.map((n) => [n.id, n]));
    const abs = graph.nodes.map((n) => ({ n, p: absolutePosition(n, byId), s: estimateSize(n) }));
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const { p, s } of abs) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + s.width);
      maxY = Math.max(maxY, p.y + s.height);
    }
    const b = abs.length ? { x: minX, y: minY, width: maxX - minX, height: maxY - minY } : { x: 0, y: 0, width: 1, height: 1 };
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

type Filter = TemplateCategory | "all";

const COUNTS = new Map<Filter, number>([
  ["all", TEMPLATES.length],
  ...TEMPLATE_CATEGORIES.map((c) => [c.key, TEMPLATES.filter((t) => t.category === c.key).length] as [Filter, number]),
]);

function TemplateCard({
  t,
  onPick,
  busyKey,
  actionLabel,
  showCategory,
}: {
  t: ArchTemplate;
  onPick: (t: ArchTemplate) => void;
  busyKey?: string | null;
  actionLabel: string;
  showCategory: boolean;
}) {
  const cat = getTemplateCategory(t.category);
  return (
    <button
      type="button"
      disabled={Boolean(busyKey)}
      onClick={() => onPick(t)}
      className={cx(
        "group flex flex-col overflow-hidden rounded-xl border border-line bg-surface text-left transition-colors hover:border-accent focus-visible:border-accent disabled:opacity-60",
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
        {showCategory && (
          <p className="mt-0.5 text-[11px] text-ink-3">
            {cat.icon} {cat.label}
          </p>
        )}
        <p className="mt-1 flex-1 text-[13px] leading-relaxed text-ink-2">{t.summary}</p>
        <span className="mt-3 text-xs font-medium text-accent-ink opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          {busyKey === t.key ? "Đang tạo…" : `${actionLabel} →`}
        </span>
      </div>
    </button>
  );
}

export default function TemplateGallery({
  onPick,
  onClose,
  title = "Thư viện mẫu",
  actionLabel = "Chèn vào canvas",
  busyKey,
  initialCategory = "all",
}: {
  onPick: (template: ArchTemplate) => void;
  onClose: () => void;
  title?: string;
  actionLabel?: string;
  busyKey?: string | null;
  initialCategory?: Filter;
}) {
  const [filter, setFilter] = useState<Filter>(initialCategory);
  const [query, setQuery] = useState("");

  const q = normalizeSearch(query.trim());
  const results = useMemo(() => {
    if (!q) return null;
    return TEMPLATES.filter((t) =>
      normalizeSearch(`${t.name} ${t.summary} ${getTemplateCategory(t.category).label}`).includes(q),
    );
  }, [q]);

  const grid = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";
  const card = (t: ArchTemplate, showCategory: boolean) => (
    <TemplateCard key={t.key} t={t} onPick={onPick} busyKey={busyKey} actionLabel={actionLabel} showCategory={showCategory} />
  );

  let body: ReactNode;
  if (results) {
    body =
      results.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink-3">Không có mẫu nào khớp “{query.trim()}”.</p>
      ) : (
        <div className={grid}>{results.map((t) => card(t, true))}</div>
      );
  } else if (filter === "all") {
    body = (
      <div className="space-y-7">
        {TEMPLATE_CATEGORIES.map((c) => (
          <section key={c.key} aria-labelledby={`tpl-sec-${c.key}`}>
            <div className="mb-2.5 flex items-baseline gap-2">
              <h3 id={`tpl-sec-${c.key}`} className="text-sm font-semibold">
                <span aria-hidden="true">{c.icon}</span> {c.label}
              </h3>
              <span className="truncate text-xs text-ink-3">{c.hint}</span>
            </div>
            <div className={grid}>{TEMPLATES.filter((t) => t.category === c.key).map((t) => card(t, false))}</div>
          </section>
        ))}
      </div>
    );
  } else {
    const c = getTemplateCategory(filter);
    body = (
      <>
        <p className="mb-3 text-sm text-ink-2">{c.hint}</p>
        <div className={grid}>{TEMPLATES.filter((t) => t.category === filter).map((t) => card(t, false))}</div>
      </>
    );
  }

  const filters: { key: Filter; label: string; icon: string }[] = [
    { key: "all", label: "Tất cả", icon: "✦" },
    ...TEMPLATE_CATEGORIES.map((c) => ({ key: c.key as Filter, label: c.label, icon: c.icon })),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-2 sm:p-4"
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
        className="flex h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-overlay)]"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 sm:px-5">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          <span className="hidden text-sm text-ink-3 md:inline">
            {TEMPLATES.length} mẫu · điểm xuất phát để brainstorm, sửa thoải mái sau khi chèn.
          </span>
          <div className="ml-auto flex items-center gap-2">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm mẫu… (vd: sự kiện, OKR, RAG)"
              aria-label="Tìm mẫu"
              className="w-48 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-accent sm:w-64"
            />
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2 py-1 text-sm text-ink-2 hover:bg-hover"
              aria-label="Đóng"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <nav
            aria-label="Nhóm mẫu"
            className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-3 py-2 md:w-64 md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:py-3"
          >
            {filters.map((f) => {
              const active = !results && filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setFilter(f.key);
                    setQuery("");
                  }}
                  aria-current={active ? "true" : undefined}
                  className={cx(
                    "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                    active ? "bg-accent-soft font-medium text-accent-ink" : "text-ink-2 hover:bg-hover",
                  )}
                >
                  <span aria-hidden="true" className="w-5 text-center">
                    {f.icon}
                  </span>
                  <span className="min-w-0 md:flex-1 md:truncate">{f.label}</span>
                  <span className="shrink-0 text-xs tabular-nums text-ink-3">{COUNTS.get(f.key)}</span>
                </button>
              );
            })}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">{body}</div>
        </div>
      </div>
    </div>
  );
}
