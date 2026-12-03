"use client";

/**
 * Node + dây tùy chỉnh cho canvas Cola-Thinking (React Flow).
 *
 * - Node: thẻ có icon + màu theo loại, 8 cổng nối (source + target ở cả
 *   4 phía), sửa chữ trực tiếp bằng nhấp đúp, bong bóng chú thích (i).
 * - Dây: path SVG tự tính (cong / góc vuông / thẳng) qua src/lib/edge-path,
 *   mũi tên định hướng, bong bóng chú thích ở điểm giữa.
 */
import { useState } from "react";
import {
  EdgeLabelRenderer,
  Handle,
  Position,
  type Edge as RFEdge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { getNodeType, type EdgeStyle, type PortSide } from "@/lib/node-types";
import { edgeMidpoint, edgePath } from "@/lib/edge-path";

export type ColaNodeData = {
  label: string;
  nodeType: string;
  annotation: string | null;
  /** true khi bong bóng chú thích đang mở (bấm (i) hoặc "Mở hết"). */
  showNote?: boolean;
};

export type ColaNode = Node<ColaNodeData, "cola">;

export type ColaEdgeData = {
  edgeStyle: EdgeStyle;
  label: string;
  annotation: string | null;
  fanOffset: number;
  /** true khi bong bóng chú thích đang mở (bấm (i) hoặc "Mở hết"). */
  showNote?: boolean;
};

export type ColaEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  data: ColaEdgeData;
};

const HANDLE_POSITIONS: { side: PortSide; position: Position }[] = [
  { side: "top", position: Position.Top },
  { side: "right", position: Position.Right },
  { side: "bottom", position: Position.Bottom },
  { side: "left", position: Position.Left },
];

export function ColaNode({ id, data, selected }: NodeProps<ColaNode>) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(data.label);
  const def = getNodeType(data.nodeType);
  const hasAnnotation = Boolean(data.annotation?.trim());

  // Lưu chữ mới: bắn sự kiện lên CanvasEditor qua window (tránh prop drilling
  // qua React Flow). CanvasEditor lắng nghe "cola:node-label".
  function commitLabel() {
    setEditing(false);
    if (draft !== data.label) {
      window.dispatchEvent(
        new CustomEvent("cola:node-label", { detail: { id, label: draft } }),
      );
    }
  }

  return (
    <div
      className={`relative w-[180px] rounded-xl border-2 bg-white px-3 py-2 shadow-sm ${
        selected ? "border-zinc-900" : "border-zinc-200"
      }`}
      style={{ borderTopColor: def.color, borderTopWidth: 4 }}
    >
      {HANDLE_POSITIONS.map(({ side, position }) => (
        <span key={side}>
          <Handle
            type="target"
            position={position}
            id={`${side}-target`}
            className="!h-3 !w-3 !border-2 !border-white !bg-zinc-500"
          />
          <Handle
            type="source"
            position={position}
            id={`${side}-source`}
            className="!h-3 !w-3 !border-2 !border-white !bg-zinc-900"
          />
        </span>
      ))}

      {/* Bong bóng chú thích (i) — bấm mới mở nội dung, không lẫn trong node. */}
      <button
        type="button"
        aria-label="Chú thích của node"
        onClick={(e) => {
          e.stopPropagation();
          window.dispatchEvent(
            new CustomEvent("cola:node-note", { detail: { id } }),
          );
        }}
        className={`nodrag nopan absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-bold ${
          hasAnnotation
            ? "border-amber-600 bg-amber-100 text-amber-800"
            : "border-zinc-300 bg-amber-50 text-zinc-400"
        }`}
      >
        i
      </button>

      <div className="flex items-center gap-2">
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-base text-white"
          style={{ backgroundColor: def.color }}
        >
          {def.icon}
        </span>
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitLabel}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitLabel();
              if (e.key === "Escape") {
                setDraft(data.label);
                setEditing(false);
              }
            }}
            className="nodrag nopan min-w-0 flex-1 rounded border border-zinc-300 px-1 py-0.5 text-sm"
          />
        ) : (
          <span
            className="min-w-0 flex-1 cursor-text break-words text-sm font-medium"
            onDoubleClick={() => {
              setDraft(data.label);
              setEditing(true);
            }}
            title="Nhấp đúp để sửa chữ"
          >
            {data.label || "(chưa đặt tên)"}
          </span>
        )}
      </div>
      <div className="mt-1 text-[11px] text-zinc-500">{def.label}</div>
      {data.showNote && data.annotation?.trim() ? (
        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-zinc-700">
          {data.annotation}
        </div>
      ) : null}
    </div>
  );
}

function sideFromHandle(handle: string | null | undefined, fallback: PortSide): PortSide {
  if (!handle) return fallback;
  const side = handle.split("-")[0];
  if (side === "top" || side === "right" || side === "bottom" || side === "left") {
    return side;
  }
  return fallback;
}

export function ColaEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourceHandleId,
  targetHandleId,
  data,
  selected,
}: EdgeProps<RFEdge<ColaEdgeData, "cola">>) {
  const d = (data ?? {}) as Partial<ColaEdgeData>;
  const style: EdgeStyle = d.edgeStyle ?? "bezier";
  const fanOffset = d.fanOffset ?? 0;
  const sourceSide = sideFromHandle(sourceHandleId, "right");
  const targetSide = sideFromHandle(targetHandleId, "left");
  const source = { x: sourceX, y: sourceY };
  const target = { x: targetX, y: targetY };
  const path = edgePath(source, target, sourceSide, targetSide, style, fanOffset);
  const mid = edgeMidpoint(source, target, fanOffset);
  const hasAnnotation = Boolean(d.annotation?.trim());
  const markerId = `arrow-${id}`;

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
          <path d="M0,0 L0,6 L9,3 z" fill={selected ? "#09090b" : "#52525b"} />
        </marker>
      </defs>
      <path
        d={path}
        fill="none"
        stroke={selected ? "#09090b" : "#52525b"}
        strokeWidth={selected ? 2.5 : 2}
        markerEnd={`url(#${markerId})`}
      />
      <EdgeLabelRenderer>
        <div
          className="nodrag nopan absolute flex items-center gap-1"
          style={{
            transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y}px)`,
            pointerEvents: "all",
          }}
        >
          {d.label ? (
            <span className="rounded bg-white px-1.5 py-0.5 text-[11px] text-zinc-700 shadow-sm ring-1 ring-zinc-200">
              {d.label}
            </span>
          ) : null}
          {d.showNote && d.annotation?.trim() ? (
            <span className="max-w-[220px] rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-zinc-700 shadow-sm">
              {d.annotation}
            </span>
          ) : null}
          <button
            type="button"
            aria-label="Chú thích của dây"
            onClick={(e) => {
              e.stopPropagation();
              window.dispatchEvent(
                new CustomEvent("cola:edge-note", { detail: { id } }),
              );
            }}
            className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-bold ${
              hasAnnotation
                ? "border-amber-600 bg-amber-100 text-amber-800"
                : "border-zinc-300 bg-amber-50 text-zinc-400"
            }`}
          >
            i
          </button>
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
