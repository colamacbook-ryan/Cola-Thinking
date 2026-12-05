/**
 * Công cụ dựng mẫu: 2 cách
 *  - Đặt tay trên lưới (node/group/child/edge) — cho mẫu cần bố cục cố định
 *    (Business Model Canvas, SWOT, 5 áp lực…), gọi `finish()` ở cuối.
 *  - Khai báo gọn rồi tự xếp (`auto()`) — cho mẫu dạng luồng / mindmap.
 * Id trong mẫu là id tạm; khi chèn/lưu sẽ được đổi thành UUID mới.
 */
import type { Graph, GraphEdge, GraphNode } from "../graph";
import { absolutePosition } from "../graph";
import type { LayoutDirection } from "../auto-layout";
import { CARD_W, fitGroupsToChildren, type Size } from "../canvas-ops";
import { layoutNested } from "../nested-layout";
import type { EdgeKind, NodeStatus, PortSide } from "../node-types";

export type TemplateCategory =
  | "ai"
  | "business"
  | "marketing"
  | "production"
  | "economics"
  | "education"
  | "training"
  | "event"
  | "film"
  | "project";

export interface ArchTemplate {
  key: string;
  category: TemplateCategory;
  name: string;
  icon: string;
  summary: string;
  build: () => Graph;
}

/* ------------------------------------------------------------------ */
/* Ước lượng kích thước thẻ (để xếp mẫu không chồng nhau)              */
/* ------------------------------------------------------------------ */

/**
 * Ước lượng chiều cao thẻ theo nội dung (tên 1–2 dòng, ô công nghệ, mô tả
 * tối đa 2 dòng, tags) — hơi dư để thẻ thật không đè nhau.
 */
export function estimateSize(n: GraphNode): Size {
  if (n.type === "group") return { width: n.width ?? 520, height: n.height ?? 320 };
  if (n.type === "sticky") return { width: 200, height: 120 };
  let h = 60;
  if (n.label.length > 22) h += 18;
  if (n.tech.trim()) h += 24;
  const d = n.description.trim();
  if (d) h += d.length > 28 || d.includes("\n") ? 36 : 20;
  if (n.tags.length) h += 22;
  return { width: CARD_W, height: h };
}

/* ------------------------------------------------------------------ */
/* Đặt tay trên lưới                                                   */
/* ------------------------------------------------------------------ */

/* Lưới: 1 cột = 280px, 1 hàng = 140px. */
export const COL = 280;
export const ROW = 140;

export type NodeOpts = Partial<
  Pick<GraphNode, "description" | "tech" | "tags" | "annotation" | "parentId" | "color">
> & { status?: NodeStatus };

export function node(
  id: string,
  type: string,
  label: string,
  col: number,
  row: number,
  opts: NodeOpts = {},
): GraphNode {
  return {
    id,
    type,
    label,
    positionX: col * COL,
    positionY: row * ROW,
    annotation: opts.annotation ?? null,
    description: opts.description ?? "",
    status: opts.status ?? "idea",
    color: opts.color ?? null,
    width: null,
    height: null,
    parentId: opts.parentId ?? null,
    tags: opts.tags ?? [],
    tech: opts.tech ?? "",
  };
}

/** Khung (group). Node con dùng tọa độ lưới TƯƠNG ĐỐI với khung. */
export function group(
  id: string,
  label: string,
  col: number,
  row: number,
  cols: number,
  rows: number,
  description = "",
): GraphNode {
  return {
    ...node(id, "group", label, col, row, { description }),
    width: cols * COL - 40,
    height: rows * ROW,
  };
}

/** Node con trong khung: lùi vào 30px, chừa 56px cho tiêu đề khung. */
export function child(
  parentId: string,
  id: string,
  type: string,
  label: string,
  col: number,
  row: number,
  opts: NodeOpts = {},
): GraphNode {
  const n = node(id, type, label, col, row, { ...opts, parentId });
  return { ...n, positionX: n.positionX + 30, positionY: n.positionY + 56 };
}

let edgeSeq = 0;
export function edge(
  source: string,
  target: string,
  kind: EdgeKind = "flow",
  label = "",
  sides: [PortSide, PortSide] = ["right", "left"],
): GraphEdge {
  edgeSeq += 1;
  return {
    id: `t-e${edgeSeq}`,
    sourceNodeId: source,
    targetNodeId: target,
    sourceSide: sides[0],
    targetSide: sides[1],
    edgeStyle: "bezier",
    kind,
    animated: kind === "async",
    label,
    annotation: null,
  };
}

export const DOWN: [PortSide, PortSide] = ["bottom", "top"];
export const UP: [PortSide, PortSide] = ["top", "bottom"];

/** Chọn cổng nối theo vị trí thật của 2 node (ngang nếu lệch ngang nhiều hơn). */
export function smartSides(graph: Graph): Graph {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const center = (id: string) => {
    const n = byId.get(id);
    if (!n) return null;
    const p = absolutePosition(n, byId);
    const s = estimateSize(n);
    return { x: p.x + s.width / 2, y: p.y + s.height / 2 };
  };
  return {
    nodes: graph.nodes,
    edges: graph.edges.map((e) => {
      const a = center(e.sourceNodeId);
      const b = center(e.targetNodeId);
      if (!a || !b) return e;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const sides: [PortSide, PortSide] =
        Math.abs(dx) >= Math.abs(dy) * 1.2
          ? dx >= 0
            ? ["right", "left"]
            : ["left", "right"]
          : dy >= 0
            ? ["bottom", "top"]
            : ["top", "bottom"];
      return { ...e, sourceSide: sides[0], targetSide: sides[1] };
    }),
  };
}

/** Vùng nới vừa node con (giữ nguyên cổng nối đã chọn tay). */
export function fitGroups(graph: Graph): Graph {
  const boxes = graph.nodes.map((n) => ({
    ...n,
    position: { x: n.positionX, y: n.positionY },
    parentId: n.parentId ?? undefined,
    width: n.width ?? undefined,
    height: n.height ?? undefined,
  }));
  const fitted = fitGroupsToChildren(boxes, (b) => estimateSize(graph.nodes.find((n) => n.id === b.id)!));
  const nodes = graph.nodes.map((n, i) => {
    const f = fitted[i];
    return {
      ...n,
      positionX: f.position.x,
      positionY: f.position.y,
      width: n.type === "group" ? (f.width ?? n.width) : n.width,
      height: n.type === "group" ? (f.height ?? n.height) : n.height,
    };
  });
  return { nodes, edges: graph.edges };
}

/** Hoàn thiện mẫu đặt tay: vùng nới vừa node con + chọn cổng nối hợp lý. */
export function finish(graph: Graph): Graph {
  return smartSides(fitGroups(graph));
}

/* ------------------------------------------------------------------ */
/* Khai báo gọn + tự xếp                                               */
/* ------------------------------------------------------------------ */

export interface AutoNodeOpts {
  /** Vùng chứa node. */
  in?: string;
  /** Mô tả / câu hỏi gợi ý. */
  d?: string;
  /** Ô ngắn: công nghệ, con số, thời lượng. */
  t?: string;
  tags?: string[];
  s?: NodeStatus;
  note?: string;
}

export type AutoNode = [id: string, type: string, label: string, opts?: AutoNodeOpts];
export type AutoGroup = [id: string, label: string, opts?: { in?: string; d?: string }];
export type AutoEdge = [source: string, target: string, kind?: EdgeKind, label?: string];

export interface AutoSpec {
  direction?: LayoutDirection;
  /** Hướng xếp bên trong vùng (mặc định như `direction`). */
  inner?: LayoutDirection;
  groups?: AutoGroup[];
  nodes: AutoNode[];
  edges: AutoEdge[];
}

export function auto(spec: AutoSpec): Graph {
  const direction = spec.direction ?? "LR";
  const groups: GraphNode[] = (spec.groups ?? []).map(([id, label, o]) => ({
    ...node(id, "group", label, 0, 0, { description: o?.d ?? "", parentId: o?.in ?? null }),
    width: 0,
    height: 0,
  }));
  const items: GraphNode[] = spec.nodes.map(([id, type, label, o]) =>
    node(id, type, label, 0, 0, {
      parentId: o?.in ?? null,
      description: o?.d ?? "",
      tech: o?.t ?? "",
      tags: o?.tags ?? [],
      status: o?.s,
      annotation: o?.note ?? null,
    }),
  );
  const all = [...groups, ...items];
  const edges = spec.edges.map(([s, t, kind, label]) => edge(s, t, kind ?? "flow", label ?? ""));
  const { positions, groupSizes } = layoutNested(
    all.map((n) => ({ ...n, parentId: n.parentId })),
    edges.map((e) => ({ source: e.sourceNodeId, target: e.targetNodeId })),
    (n) => estimateSize(n),
    { direction, innerDirection: spec.inner, rankGap: direction === "LR" ? 100 : 80, nodeGap: 34 },
  );
  const nodes = all.map((n) => {
    const p = positions.get(n.id) ?? { x: 0, y: 0 };
    const s = groupSizes.get(n.id);
    return {
      ...n,
      positionX: Math.round(p.x),
      positionY: Math.round(p.y),
      width: n.type === "group" ? Math.round(s?.width ?? 360) : null,
      height: n.type === "group" ? Math.round(s?.height ?? 200) : null,
    };
  });
  return smartSides({ nodes, edges });
}
