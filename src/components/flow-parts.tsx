"use client";

/**
 * Node + dây tùy chỉnh cho canvas Cola-Thinking (React Flow) — v2.
 *
 * - ColaNode: thẻ thành phần (icon + màu theo loại, trạng thái, công nghệ,
 *   tag, mô tả rút gọn), 8 cổng nối (source + target ở 4 phía), sửa chữ
 *   trực tiếp, bong bóng chú thích (i).
 * - GroupNode: khung bao (VPS, cụm, ranh giới tin cậy) kéo giãn được.
 * - StickyNode: giấy nhớ vàng ghi ý tưởng tự do.
 * - ColaEdge: path SVG tự tính (cong / góc vuông / thẳng), màu + nét theo
 *   loại liên kết, mũi tên, hiệu ứng chạy, nhãn + chú thích ở điểm giữa.
 *
 * Node/dây gọi ngược lên editor qua EditorActionsContext (không qua window).
 */
import { createContext, memo, useContext, useEffect, useRef, useState } from "react";
import {
  EdgeLabelRenderer,
  Handle,
  NodeResizer,
  Position,
  type EdgeProps,
  type NodeProps,
} from "@xyflow/react";
import {
  getEdgeKind,
  getNodeStatus,
  getNodeType,
  type EdgeStyle,
  type PortSide,
} from "@/lib/node-types";
import { edgeMidpoint, edgePath } from "@/lib/edge-path";
import type { ColaEdge as ColaEdgeT, ColaNode as ColaNodeT } from "@/lib/flow-convert";

export type { ColaEdgeData, ColaNodeData } from "@/lib/flow-convert";

/* ------------------------------------------------------------------ */
/* Context: node/dây → editor                                          */
/* ------------------------------------------------------------------ */

export interface EditorActions {
  commitLabel: (id: string, label: string) => void;
  clearAutoEdit: (id: string) => void;
  openNodeNote: (id: string) => void;
  openEdgeNote: (id: string) => void;
  onGroupResizeStart: () => void;
}

const noop = () => {};
export const EditorActionsContext = createContext<EditorActions>({
  commitLabel: noop,
  clearAutoEdit: noop,
  openNodeNote: noop,
  openEdgeNote: noop,
  onGroupResizeStart: noop,
});

/* ------------------------------------------------------------------ */
/* Cổng nối                                                            */
/* ------------------------------------------------------------------ */

const HANDLE_POSITIONS: { side: PortSide; position: Position }[] = [
  { side: "top", position: Position.Top },
  { side: "right", position: Position.Right },
  { side: "bottom", position: Position.Bottom },
  { side: "left", position: Position.Left },
];

function Ports() {
  return (
    <>
      {HANDLE_POSITIONS.map(({ side, position }) => (
        <span key={side}>
          <Handle type="target" position={position} id={`${side}-target`} className="cola-handle cola-handle-target" />
          <Handle type="source" position={position} id={`${side}-source`} className="cola-handle cola-handle-source" />
        </span>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Sửa chữ trực tiếp                                                   */
/* ------------------------------------------------------------------ */

function useInlineEdit(id: string, label: string, autoEdit: boolean | undefined) {
  const actions = useContext(EditorActionsContext);
  const [editing, setEditing] = useState(Boolean(autoEdit));
  const [draft, setDraft] = useState(label);
  // Mẫu "điều chỉnh state khi prop đổi" của React: F2 / node mới bật
  // autoEdit → mở ô sửa ngay trong lần render này (không cần effect).
  const [prevAutoEdit, setPrevAutoEdit] = useState(autoEdit);
  if (autoEdit !== prevAutoEdit) {
    setPrevAutoEdit(autoEdit);
    if (autoEdit) {
      setDraft(label);
      setEditing(true);
    }
  }

  // Tắt cờ autoEdit trong dữ liệu (để undo/redo không mở lại ô sửa).
  useEffect(() => {
    if (autoEdit) actions.clearAutoEdit(id);
  }, [autoEdit, id, actions]);

  const start = () => {
    setDraft(label);
    setEditing(true);
  };
  const commit = () => {
    setEditing(false);
    if (draft !== label) actions.commitLabel(id, draft);
  };
  const cancel = () => {
    setDraft(label);
    setEditing(false);
  };
  return { editing, draft, setDraft, start, commit, cancel };
}

function LabelEditor({
  value,
  onChange,
  onCommit,
  onCancel,
  multiline,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  onCommit: () => void;
  onCancel: () => void;
  multiline?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    // Node mới bị React Flow ẩn (visibility: hidden) cho tới khi đo xong
    // kích thước → focus() lần đầu có thể trượt. Thử lại vài khung hình.
    let tries = 0;
    let frame = 0;
    const attempt = () => {
      const el = ref.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      if (document.activeElement === el) {
        el.select();
        return;
      }
      if (tries++ < 20) frame = requestAnimationFrame(attempt);
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      maxLength={500}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onCommit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter" && (!multiline || !e.shiftKey)) {
          e.preventDefault();
          onCommit();
        }
        if (e.key === "Escape") onCancel();
      }}
      className={`nodrag nopan nowheel w-full resize-none overflow-hidden rounded border border-accent bg-white px-1 py-0.5 outline-none ${className ?? ""}`}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Nút chú thích (i)                                                   */
/* ------------------------------------------------------------------ */

function NoteButton({
  hasNote,
  onClick,
  className,
  label,
}: {
  hasNote: boolean;
  onClick: () => void;
  className?: string;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={hasNote ? "Xem chú thích" : "Thêm chú thích"}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`nodrag nopan flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-bold ${
        hasNote
          ? "border-amber-600 bg-amber-100 text-amber-800"
          : "border-line bg-amber-50 text-ink-3"
      } ${className ?? ""}`}
    >
      i
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* ColaNode — thẻ thành phần                                           */
/* ------------------------------------------------------------------ */

export const ColaNode = memo(function ColaNode({ id, data, selected }: NodeProps<ColaNodeT>) {
  const actions = useContext(EditorActionsContext);
  const def = getNodeType(data.nodeType);
  const color = data.color ?? def.color;
  const status = getNodeStatus(data.status);
  const hasAnnotation = Boolean(data.annotation?.trim());
  const edit = useInlineEdit(id, data.label, data.autoEdit);

  return (
    <div
      className={`cola-node group/node relative w-[220px] rounded-xl border bg-white shadow-[0_1px_2px_rgb(0_0_0/0.05)] transition-[box-shadow,opacity] duration-150 ${
        selected ? "border-accent ring-2 ring-accent/25" : data.status === "risk" ? "border-danger/50" : "border-line"
      } ${data.dimmed ? "opacity-30" : ""}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1 rounded-l-xl"
        style={{ backgroundColor: color }}
      />
      <Ports />

      {(hasAnnotation || selected) && (
        <NoteButton
          hasNote={hasAnnotation}
          label="Chú thích của node"
          onClick={() => actions.openNodeNote(id)}
          className="absolute -right-2 -top-2"
        />
      )}

      <div className="py-2 pl-3.5 pr-2.5">
        <div className="flex items-start gap-2">
          <span
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[15px] leading-none"
            style={{ backgroundColor: `${color}1a`, color }}
            aria-hidden="true"
          >
            {def.icon}
          </span>
          <div className="min-w-0 flex-1">
            {edit.editing ? (
              <LabelEditor
                value={edit.draft}
                onChange={edit.setDraft}
                onCommit={edit.commit}
                onCancel={edit.cancel}
                className="text-[13px] font-semibold"
              />
            ) : (
              <div
                className="line-clamp-2 cursor-text break-words text-[13px] font-semibold leading-snug text-ink"
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  edit.start();
                }}
                title="Nhấp đúp để sửa tên"
              >
                {data.label || <span className="font-normal text-ink-3">(chưa đặt tên)</span>}
              </div>
            )}
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-3">
              <span className="truncate">{def.label}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex shrink-0 items-center gap-1" title={`Trạng thái: ${status.label}`}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: status.color }} />
                {status.label}
              </span>
            </div>
          </div>
        </div>

        {data.tech?.trim() ? (
          <div className="mt-1.5 truncate rounded-md bg-hover px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2" title={data.tech}>
            {data.tech}
          </div>
        ) : null}

        {data.description?.trim() ? (
          <p className="mt-1.5 line-clamp-2 whitespace-pre-line text-[11px] leading-snug text-ink-2">
            {data.description}
          </p>
        ) : null}

        {data.tags?.length ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {data.tags.slice(0, 4).map((t) => (
              <span key={t} className="rounded bg-accent-soft px-1.5 py-px text-[10px] font-medium text-accent-ink">
                #{t}
              </span>
            ))}
            {data.tags.length > 4 ? <span className="text-[10px] text-ink-3">+{data.tags.length - 4}</span> : null}
          </div>
        ) : null}

        {data.showNote && hasAnnotation ? (
          <div className="mt-2 whitespace-pre-line rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-ink-2">
            {data.annotation}
          </div>
        ) : null}
      </div>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* GroupNode — khung / vùng                                            */
/* ------------------------------------------------------------------ */

export const GroupNode = memo(function GroupNode({ id, data, selected }: NodeProps<ColaNodeT>) {
  const actions = useContext(EditorActionsContext);
  const color = data.color ?? getNodeType("group").color;
  const edit = useInlineEdit(id, data.label, data.autoEdit);
  const hasAnnotation = Boolean(data.annotation?.trim());

  return (
    <div
      className={`cola-group relative h-full w-full rounded-2xl border-2 border-dashed ${data.dimmed ? "opacity-40" : ""}`}
      style={{ borderColor: selected ? color : `${color}66`, backgroundColor: `${color}0d` }}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={200}
        minHeight={140}
        color={color}
        onResizeStart={actions.onGroupResizeStart}
        handleClassName="!h-2.5 !w-2.5 !rounded-sm"
      />
      <Ports />
      <div className="flex items-center gap-2 px-3 pt-2">
        <span
          className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em]"
          style={{ backgroundColor: `${color}1f`, color }}
        >
          Vùng
        </span>
        {edit.editing ? (
          <div className="min-w-0 flex-1">
            <LabelEditor
              value={edit.draft}
              onChange={edit.setDraft}
              onCommit={edit.commit}
              onCancel={edit.cancel}
              className="text-sm font-semibold"
            />
          </div>
        ) : (
          <span
            className="min-w-0 flex-1 cursor-text truncate text-sm font-semibold text-ink"
            onDoubleClick={(e) => {
              e.stopPropagation();
              edit.start();
            }}
            title="Nhấp đúp để sửa tên vùng"
          >
            {data.label || "Vùng chưa đặt tên"}
          </span>
        )}
        {(hasAnnotation || selected) && (
          <NoteButton hasNote={hasAnnotation} label="Chú thích của vùng" onClick={() => actions.openNodeNote(id)} />
        )}
      </div>
      {data.tech?.trim() ? (
        <div className="px-3 pt-0.5 font-mono text-[10.5px] text-ink-2">{data.tech}</div>
      ) : null}
      {data.showNote && hasAnnotation ? (
        <div className="mx-3 mt-1 max-w-sm whitespace-pre-line rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-ink-2">
          {data.annotation}
        </div>
      ) : null}
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* StickyNode — giấy nhớ                                               */
/* ------------------------------------------------------------------ */

export const StickyNode = memo(function StickyNode({ id, data, selected }: NodeProps<ColaNodeT>) {
  const edit = useInlineEdit(id, data.label, data.autoEdit);
  return (
    <div
      className={`cola-node relative min-h-[120px] w-[200px] rotate-[-0.6deg] rounded-md border p-3 shadow-[0_4px_12px_rgb(0_0_0/0.08)] ${
        selected ? "border-amber-500 ring-2 ring-amber-300" : "border-amber-200"
      } ${data.dimmed ? "opacity-30" : ""}`}
      style={{ backgroundColor: data.color ? `${data.color}26` : "#fef9c3" }}
    >
      <Ports />
      {edit.editing ? (
        <LabelEditor
          multiline
          value={edit.draft}
          onChange={edit.setDraft}
          onCommit={edit.commit}
          onCancel={edit.cancel}
          className="bg-transparent text-[13px] leading-snug"
        />
      ) : (
        <p
          className="cursor-text whitespace-pre-line break-words text-[13px] leading-snug text-ink"
          onDoubleClick={(e) => {
            e.stopPropagation();
            edit.start();
          }}
          title="Nhấp đúp để viết (Shift+Enter xuống dòng)"
        >
          {data.label || <span className="text-ink-3">Ghi ý tưởng…</span>}
        </p>
      )}
      {data.description?.trim() ? (
        <p className="mt-2 whitespace-pre-line text-[11px] text-ink-2">{data.description}</p>
      ) : null}
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* ColaEdge — dây                                                      */
/* ------------------------------------------------------------------ */

function sideFromHandle(handle: string | null | undefined, fallback: PortSide): PortSide {
  const side = (handle ?? "").split("-")[0];
  return side === "top" || side === "right" || side === "bottom" || side === "left"
    ? side
    : fallback;
}

export const ColaEdge = memo(function ColaEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourceHandleId,
  targetHandleId,
  data,
  selected,
}: EdgeProps<ColaEdgeT>) {
  const actions = useContext(EditorActionsContext);
  const style: EdgeStyle = data?.edgeStyle ?? "bezier";
  const kind = getEdgeKind(data?.kind);
  const fanOffset = data?.fanOffset ?? 0;
  const source = { x: sourceX, y: sourceY };
  const target = { x: targetX, y: targetY };
  const path = edgePath(
    source,
    target,
    sideFromHandle(sourceHandleId, "right"),
    sideFromHandle(targetHandleId, "left"),
    style,
    fanOffset,
  );
  const mid = edgeMidpoint(source, target, fanOffset);
  const hasAnnotation = Boolean(data?.annotation?.trim());
  const stroke = selected ? "#6d5ef0" : kind.color;
  const markerId = `arrow-${id}`;
  const animated = data?.animated ?? false;
  const dash = kind.dash || (animated ? "8 5" : "");

  return (
    <>
      <defs>
        <marker
          id={markerId}
          markerWidth="10"
          markerHeight="10"
          refX="8"
          refY="3"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d="M0,0 L0,6 L9,3 z" fill={stroke} />
        </marker>
      </defs>
      {/* Vùng bấm rộng, trong suốt — dễ chọn dây mảnh. */}
      <path d={path} fill="none" stroke="transparent" strokeWidth={18} />
      <path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth={selected ? 2.5 : 1.75}
        strokeDasharray={dash || undefined}
        markerEnd={`url(#${markerId})`}
        className={animated ? "cola-edge-animated" : undefined}
      />
      <EdgeLabelRenderer>
        <div
          className="nodrag nopan absolute flex items-center gap-1"
          style={{
            transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y}px)`,
            pointerEvents: "all",
          }}
        >
          {data?.label ? (
            <span
              className="max-w-[180px] truncate rounded-md bg-white px-1.5 py-0.5 text-[11px] font-medium shadow-sm ring-1"
              style={{ color: kind.key === "flow" ? "#52525b" : kind.color, ["--tw-ring-color" as string]: `${kind.color}40` }}
            >
              {data.label}
            </span>
          ) : null}
          {data?.showNote && hasAnnotation ? (
            <span className="max-w-[220px] whitespace-pre-line rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-ink-2 shadow-sm">
              {data.annotation}
            </span>
          ) : null}
          {(hasAnnotation || selected) && (
            <NoteButton hasNote={hasAnnotation} label="Chú thích của dây" onClick={() => actions.openEdgeNote(id)} />
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
});

export const nodeTypes = { cola: ColaNode, group: GroupNode, sticky: StickyNode };
export const edgeTypes = { cola: ColaEdge };
