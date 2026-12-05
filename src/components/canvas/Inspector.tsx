"use client";

/**
 * Panel bên phải: Chỉnh sửa (node / dây / nhiều node) · Kiểm tra kiến trúc
 * · Dàn ý. Mọi thay đổi gọi ngược lên editor; ô chữ gọi onBeginEdit khi
 * focus để undo gộp cả lượt gõ thành 1 bước.
 */
import { useMemo, useState } from "react";
import {
  EDGE_KINDS,
  EDGE_STYLES,
  NODE_CATEGORIES,
  NODE_COLORS,
  NODE_STATUSES,
  NODE_TYPES,
  getEdgeKind,
  getNodeType,
  isGroupType,
  type EdgeKind,
  type EdgeStyle,
  type NodeStatus,
} from "@/lib/node-types";
import { parseTags } from "@/lib/graph";
import type { LintIssue } from "@/lib/arch-lint";
import type { ColaEdge, ColaEdgeData, ColaNode, ColaNodeData } from "@/lib/flow-convert";
import { btnDanger, btnSecondary, btnSm, cx, inputCls } from "@/components/ui";

export type AlignKind = "left" | "center" | "right" | "top" | "middle" | "bottom";

export interface InspectorProps {
  tab: "edit" | "lint" | "outline";
  onTab: (t: "edit" | "lint" | "outline") => void;
  nodes: ColaNode[];
  edges: ColaEdge[];
  selectedNodes: ColaNode[];
  selectedEdge: ColaEdge | null;
  issues: LintIssue[];
  onBeginEdit: () => void;
  updateNodeData: (ids: string[], patch: Partial<ColaNodeData>) => void;
  updateEdgeData: (id: string, patch: Partial<ColaEdgeData>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onAddChild: () => void;
  onReverseEdge: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onAlign: (kind: AlignKind) => void;
  onDistribute: (axis: "x" | "y") => void;
  onFocusNodes: (ids: string[]) => void;
}

const sectionTitle = "text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3";
const fieldLabel = "flex flex-col gap-1.5 text-[13px] font-medium text-ink";

export default function Inspector(props: InspectorProps) {
  const errorCount = props.issues.filter((i) => i.severity !== "info").length;
  return (
    <aside className="flex w-full shrink-0 flex-col border-t border-line bg-surface lg:w-[340px] lg:border-l lg:border-t-0">
      <div className="flex shrink-0 gap-1 border-b border-line px-2 pt-2" role="tablist">
        {(
          [
            ["edit", "Chỉnh sửa"],
            ["lint", `Kiểm tra${props.issues.length ? ` · ${props.issues.length}` : ""}`],
            ["outline", "Dàn ý"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={props.tab === key}
            onClick={() => props.onTab(key)}
            className={cx(
              "relative -mb-px rounded-t-lg border-b-2 px-3 py-2 text-[13px] font-medium",
              props.tab === key ? "border-accent text-ink" : "border-transparent text-ink-2 hover:text-ink",
            )}
          >
            {label}
            {key === "lint" && errorCount > 0 ? (
              <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-danger align-middle" />
            ) : null}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {props.tab === "edit" && <EditTab {...props} />}
        {props.tab === "lint" && <LintTab issues={props.issues} onFocusNodes={props.onFocusNodes} />}
        {props.tab === "outline" && <OutlineTab nodes={props.nodes} edges={props.edges} onFocusNodes={props.onFocusNodes} />}
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */

function EditTab(p: InspectorProps) {
  if (p.selectedNodes.length > 1) return <MultiEdit {...p} />;
  if (p.selectedNodes.length === 1) return <NodeEdit key={p.selectedNodes[0].id} {...p} node={p.selectedNodes[0]} />;
  if (p.selectedEdge) return <EdgeEdit key={p.selectedEdge.id} {...p} edge={p.selectedEdge} />;
  return <EmptyEdit nodes={p.nodes} edges={p.edges} />;
}

function NodeEdit(p: InspectorProps & { node: ColaNode }) {
  const { node } = p;
  const d = node.data;
  const def = getNodeType(d.nodeType);
  const isGroup = isGroupType(d.nodeType);
  const [tagText, setTagText] = useState(d.tags.join(", "));
  const set = (patch: Partial<ColaNodeData>) => p.updateNodeData([node.id], patch);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-lg text-base"
          style={{ backgroundColor: `${d.color ?? def.color}1a`, color: d.color ?? def.color }}
          aria-hidden="true"
        >
          {def.icon}
        </span>
        <div className="min-w-0">
          <p className={sectionTitle}>{isGroup ? "Vùng đã chọn" : "Thành phần đã chọn"}</p>
          {def.hint ? <p className="mt-0.5 text-xs leading-snug text-ink-3">{def.hint}</p> : null}
        </div>
      </div>

      <label className={fieldLabel}>
        Tên
        <input
          value={d.label}
          maxLength={500}
          onFocus={p.onBeginEdit}
          onChange={(e) => set({ label: e.target.value })}
          className={inputCls}
        />
      </label>

      <label className={fieldLabel}>
        Loại
        <select
          value={d.nodeType}
          onChange={(e) => {
            p.onBeginEdit();
            set({ nodeType: e.target.value });
          }}
          disabled={isGroup}
          className={inputCls}
        >
          {NODE_CATEGORIES.map((c) => (
            <optgroup key={c.key} label={c.label}>
              {NODE_TYPES.filter((t) => t.category === c.key && (isGroup || t.key !== "group") && (t.key !== "sticky" || d.nodeType === "sticky")).map((t) => (
                <option key={t.key} value={t.key}>
                  {t.icon} {t.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {!isGroup && (
        <div className={fieldLabel}>
          Trạng thái
          <div className="flex flex-wrap gap-1.5">
            {NODE_STATUSES.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  p.onBeginEdit();
                  set({ status: s.key as NodeStatus });
                }}
                aria-pressed={d.status === s.key}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                  d.status === s.key ? "border-ink bg-ink text-white" : "border-line text-ink-2 hover:bg-hover",
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <label className={fieldLabel}>
        {isGroup ? "Hạ tầng / môi trường" : "Công nghệ / stack"}
        <input
          value={d.tech}
          maxLength={200}
          list={`tech-${d.nodeType}`}
          onFocus={p.onBeginEdit}
          onChange={(e) => set({ tech: e.target.value })}
          placeholder={def.techSuggestions?.[0] ? `vd: ${def.techSuggestions[0]}` : "vd: Docker, Postgres…"}
          className={cx(inputCls, "font-mono text-[13px]")}
        />
        {def.techSuggestions?.length ? (
          <datalist id={`tech-${d.nodeType}`}>
            {def.techSuggestions.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        ) : null}
      </label>

      <label className={fieldLabel}>
        Mô tả
        <textarea
          rows={4}
          value={d.description}
          maxLength={8000}
          onFocus={p.onBeginEdit}
          onChange={(e) => set({ description: e.target.value })}
          placeholder={isGroup ? "Ranh giới này bảo vệ gì? Ai được vào?" : "Vai trò, input → output, giới hạn, điều kiện dừng…"}
          className={cx(inputCls, "resize-y leading-relaxed")}
        />
      </label>

      {!isGroup && (
        <label className={fieldLabel}>
          Tag
          <input
            value={tagText}
            onFocus={p.onBeginEdit}
            onChange={(e) => {
              setTagText(e.target.value);
              set({ tags: parseTags(e.target.value) });
            }}
            placeholder="vd: mvp, giai-doan-2, bảo-mật"
            className={inputCls}
          />
          <span className="text-xs font-normal text-ink-3">Cách nhau bằng dấu phẩy.</span>
        </label>
      )}

      <label className={fieldLabel}>
        Chú thích (bong bóng i)
        <textarea
          rows={2}
          value={d.annotation ?? ""}
          maxLength={4000}
          onFocus={p.onBeginEdit}
          onChange={(e) => set({ annotation: e.target.value || null })}
          placeholder="Ghi chú nhỏ hiện khi bấm (i)…"
          className={cx(inputCls, "resize-y")}
        />
      </label>

      <div className={fieldLabel}>
        Màu
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              p.onBeginEdit();
              set({ color: null });
            }}
            aria-pressed={!d.color}
            className={cx(
              "h-6 rounded-full border px-2 text-[11px] font-medium",
              !d.color ? "border-ink text-ink" : "border-line text-ink-2",
            )}
          >
            Theo loại
          </button>
          {NODE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Màu ${c}`}
              aria-pressed={d.color === c}
              onClick={() => {
                p.onBeginEdit();
                set({ color: c });
              }}
              className={cx("h-6 w-6 rounded-full border-2", d.color === c ? "border-ink" : "border-white ring-1 ring-line")}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-line pt-4">
        {!isGroup && (
          <button onClick={p.onAddChild} className={cx(btnSecondary, btnSm)} title="Tab">
            ＋ Nhánh con
          </button>
        )}
        <button onClick={p.onDuplicate} className={cx(btnSecondary, btnSm)} title="Ctrl+D">
          ⧉ Nhân bản
        </button>
        {isGroup ? (
          <button onClick={p.onUngroup} className={cx(btnSecondary, btnSm)} title="Ctrl+Shift+G">
            Bỏ vùng (giữ node)
          </button>
        ) : node.parentId ? (
          <button onClick={p.onUngroup} className={cx(btnSecondary, btnSm)}>
            Đưa ra khỏi vùng
          </button>
        ) : null}
        <button onClick={p.onDelete} className={cx(btnDanger, btnSm, "col-span-2")}>
          {isGroup ? "Xóa vùng (giữ node bên trong)" : "Xóa (kèm dây nối)"}
        </button>
      </div>
    </div>
  );
}

function MultiEdit(p: InspectorProps) {
  const ids = p.selectedNodes.map((n) => n.id);
  const alignBtn = (kind: AlignKind, label: string, title: string) => (
    <button onClick={() => p.onAlign(kind)} className={cx(btnSecondary, btnSm)} title={title}>
      {label}
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <p className={sectionTitle}>Đã chọn {p.selectedNodes.length} node</p>
      <div className="flex flex-col gap-1.5 text-[13px] font-medium">
        Đặt trạng thái cho tất cả
        <div className="flex flex-wrap gap-1.5">
          {NODE_STATUSES.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                p.onBeginEdit();
                p.updateNodeData(ids, { status: s.key });
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-ink-2 hover:bg-hover"
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5 text-[13px] font-medium">
        Căn hàng
        <div className="grid grid-cols-3 gap-1.5">
          {alignBtn("left", "⇤ Trái", "Căn mép trái")}
          {alignBtn("center", "↔ Giữa", "Căn giữa theo chiều ngang")}
          {alignBtn("right", "⇥ Phải", "Căn mép phải")}
          {alignBtn("top", "⤒ Trên", "Căn mép trên")}
          {alignBtn("middle", "↕ Giữa", "Căn giữa theo chiều dọc")}
          {alignBtn("bottom", "⤓ Dưới", "Căn mép dưới")}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button onClick={() => p.onDistribute("x")} className={cx(btnSecondary, btnSm)}>
            Giãn đều ngang
          </button>
          <button onClick={() => p.onDistribute("y")} className={cx(btnSecondary, btnSm)}>
            Giãn đều dọc
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-line pt-4">
        <button onClick={p.onGroup} className={cx(btnSecondary, btnSm)} title="Ctrl+G">
          ▢ Gom vào vùng
        </button>
        <button onClick={p.onDuplicate} className={cx(btnSecondary, btnSm)} title="Ctrl+D">
          ⧉ Nhân bản
        </button>
        <button onClick={p.onDelete} className={cx(btnDanger, btnSm, "col-span-2")}>
          Xóa {p.selectedNodes.length} node
        </button>
      </div>
    </div>
  );
}

function EdgeEdit(p: InspectorProps & { edge: ColaEdge }) {
  const { edge } = p;
  const d = edge.data;
  const set = (patch: Partial<ColaEdgeData>) => p.updateEdgeData(edge.id, patch);
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const name = (id: string) => byId.get(id)?.data.label || "?";
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className={sectionTitle}>Dây đã chọn</p>
        <p className="mt-1 text-sm text-ink-2">
          <span className="font-medium text-ink">{name(edge.source)}</span> →{" "}
          <span className="font-medium text-ink">{name(edge.target)}</span>
        </p>
      </div>
      <div className={fieldLabel}>
        Loại liên kết
        <div className="grid grid-cols-2 gap-1.5">
          {EDGE_KINDS.map((k) => (
            <button
              key={k.key}
              type="button"
              title={k.hint}
              aria-pressed={(d?.kind ?? "flow") === k.key}
              onClick={() => {
                p.onBeginEdit();
                set({ kind: k.key as EdgeKind, animated: k.key === "async" ? true : (d?.animated ?? false) });
              }}
              className={cx(
                "flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-xs font-medium",
                (d?.kind ?? "flow") === k.key ? "border-ink bg-hover text-ink" : "border-line text-ink-2 hover:bg-hover",
              )}
            >
              <svg width="22" height="8" aria-hidden="true">
                <line x1="0" y1="4" x2="22" y2="4" stroke={k.color} strokeWidth="2" strokeDasharray={k.dash || undefined} />
              </svg>
              {k.label}
            </button>
          ))}
        </div>
        <span className="text-xs font-normal text-ink-3">{getEdgeKind(d?.kind).hint}.</span>
      </div>
      <label className={fieldLabel}>
        Nhãn trên dây
        <input
          value={d?.label ?? ""}
          maxLength={200}
          onFocus={p.onBeginEdit}
          onChange={(e) => set({ label: e.target.value })}
          placeholder="vd: gọi khi cần, mỗi 5 phút…"
          className={inputCls}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={fieldLabel}>
          Đường
          <select
            value={d?.edgeStyle ?? "bezier"}
            onChange={(e) => {
              p.onBeginEdit();
              set({ edgeStyle: e.target.value as EdgeStyle });
            }}
            className={inputCls}
          >
            {EDGE_STYLES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-2 pb-2 text-[13px] font-medium text-ink">
          <input
            type="checkbox"
            checked={d?.animated ?? false}
            onChange={(e) => {
              p.onBeginEdit();
              set({ animated: e.target.checked });
            }}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
          Hiệu ứng chạy
        </label>
      </div>
      <label className={fieldLabel}>
        Chú thích của dây
        <textarea
          rows={3}
          value={d?.annotation ?? ""}
          maxLength={4000}
          onFocus={p.onBeginEdit}
          onChange={(e) => set({ annotation: e.target.value || null })}
          placeholder="Giao thức, tần suất, dữ liệu gì đi qua…"
          className={cx(inputCls, "resize-y")}
        />
      </label>
      <div className="grid grid-cols-2 gap-2 border-t border-line pt-4">
        <button onClick={p.onReverseEdge} className={cx(btnSecondary, btnSm)}>
          ⇄ Đảo chiều
        </button>
        <button onClick={p.onDelete} className={cx(btnDanger, btnSm)}>
          Xóa dây
        </button>
      </div>
    </div>
  );
}

function EmptyEdit({ nodes, edges }: { nodes: ColaNode[]; edges: ColaEdge[] }) {
  const kindsUsed = new Set(edges.map((e) => e.data?.kind ?? "flow"));
  return (
    <div className="flex flex-col gap-5 text-sm text-ink-2">
      <div>
        <p className={sectionTitle}>Chưa chọn gì</p>
        <p className="mt-2 leading-relaxed">
          Bấm vào node hoặc dây để chỉnh. Kéo vùng trống để chọn nhiều node (giữ Shift để chọn thêm).
        </p>
        <p className="mt-2 text-xs text-ink-3">
          {nodes.length} node · {edges.length} dây
        </p>
      </div>
      <div>
        <p className={sectionTitle}>Brainstorm nhanh</p>
        <ul className="mt-2 space-y-1.5 text-[13px]">
          <li><Kbd>Tab</Kbd> thêm nhánh con · <Kbd>Enter</Kbd> nhánh cùng cấp</li>
          <li><Kbd>Ctrl K</Kbd> bảng lệnh: thêm node, nhảy tới node, chèn mẫu</li>
          <li><Kbd>Ctrl G</Kbd> gom node đã chọn vào vùng</li>
          <li><Kbd>Ctrl Z</Kbd> hoàn tác · <Kbd>Ctrl ⇧ Z</Kbd> làm lại</li>
          <li><Kbd>?</Kbd> xem tất cả phím tắt</li>
        </ul>
      </div>
      <div>
        <p className={sectionTitle}>Chú giải dây</p>
        <ul className="mt-2 space-y-1.5">
          {EDGE_KINDS.map((k) => (
            <li key={k.key} className={cx("flex items-center gap-2 text-[13px]", !kindsUsed.has(k.key) && "opacity-60")}>
              <svg width="28" height="8" aria-hidden="true">
                <line x1="0" y1="4" x2="28" y2="4" stroke={k.color} strokeWidth="2" strokeDasharray={k.dash || undefined} />
              </svg>
              <span className="font-medium text-ink">{k.label}</span>
              <span className="truncate text-xs text-ink-3">{k.hint}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-line bg-canvas px-1.5 py-px font-mono text-[11px] text-ink-2">{children}</kbd>
  );
}

/* ------------------------------------------------------------------ */

const SEVERITY = {
  error: { label: "Cần sửa", cls: "bg-danger-soft text-danger", dot: "bg-danger" },
  warning: { label: "Nên xem", cls: "bg-warning-soft text-warning", dot: "bg-warning" },
  info: { label: "Gợi ý", cls: "bg-accent-soft text-accent-ink", dot: "bg-accent" },
} as const;

function LintTab({ issues, onFocusNodes }: { issues: LintIssue[]; onFocusNodes: (ids: string[]) => void }) {
  if (issues.length === 0) {
    return (
      <div className="flex flex-col items-center px-2 py-10 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-soft text-lg text-success">✓</span>
        <p className="mt-3 text-sm font-medium text-ink">Chưa thấy vấn đề nào</p>
        <p className="mt-1 text-[13px] text-ink-2">
          Bộ kiểm tra soi các lỗi hay gặp của kiến trúc agent: thiếu model, guardrail, tracing, eval, secret, vòng lặp agent…
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-xs text-ink-3">Gợi ý tự động theo kinh nghiệm thiết kế hệ agent — không chặn lưu.</p>
      {issues.map((issue) => {
        const s = SEVERITY[issue.severity];
        return (
          <button
            key={issue.id}
            type="button"
            disabled={issue.nodeIds.length === 0}
            onClick={() => onFocusNodes(issue.nodeIds)}
            className="rounded-xl border border-line p-3 text-left transition-colors enabled:hover:border-line-strong enabled:hover:bg-hover disabled:cursor-default"
          >
            <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold", s.cls)}>
              <span className={cx("h-1.5 w-1.5 rounded-full", s.dot)} />
              {s.label}
            </span>
            <p className="mt-1.5 text-[13px] font-semibold text-ink">{issue.title}</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-2">{issue.detail}</p>
            {issue.nodeIds.length > 0 ? (
              <p className="mt-1.5 text-xs font-medium text-accent-ink">Chọn {issue.nodeIds.length} node trên canvas →</p>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function OutlineTab({
  nodes,
  edges,
  onFocusNodes,
}: {
  nodes: ColaNode[];
  edges: ColaEdge[];
  onFocusNodes: (ids: string[]) => void;
}) {
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const query = q.trim().toLowerCase();
    const match = (n: ColaNode) =>
      !query ||
      `${n.data.label} ${n.data.tech} ${n.data.description} ${n.data.tags.join(" ")}`.toLowerCase().includes(query);
    return NODE_CATEGORIES.map((c) => ({
      cat: c,
      items: nodes.filter((n) => getNodeType(n.data.nodeType).category === c.key && match(n)),
    })).filter((g) => g.items.length > 0);
  }, [nodes, q]);
  const degree = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of edges) {
      m.set(e.source, (m.get(e.source) ?? 0) + 1);
      m.set(e.target, (m.get(e.target) ?? 0) + 1);
    }
    return m;
  }, [edges]);

  return (
    <div className="flex flex-col gap-3">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Lọc theo tên, công nghệ, tag…"
        aria-label="Lọc dàn ý"
        className={inputCls}
      />
      {groups.length === 0 && <p className="py-6 text-center text-sm text-ink-3">Không có node nào.</p>}
      {groups.map(({ cat, items }) => (
        <div key={cat.key}>
          <p className={sectionTitle}>
            {cat.label} · {items.length}
          </p>
          <ul className="mt-1.5">
            {items.map((n) => {
              const def = getNodeType(n.data.nodeType);
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => onFocusNodes([n.id])}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-hover"
                  >
                    <span aria-hidden="true" className="w-5 text-center">{def.icon}</span>
                    <span className="min-w-0 flex-1 truncate">{n.data.label || "(chưa đặt tên)"}</span>
                    {n.data.tech ? <span className="max-w-[90px] truncate font-mono text-[10.5px] text-ink-3">{n.data.tech}</span> : null}
                    <span className="text-[11px] text-ink-3" title="Số dây nối">{degree.get(n.id) ?? 0}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
