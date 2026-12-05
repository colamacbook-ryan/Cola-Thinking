/**
 * Mô hình sơ đồ dùng chung client + server (v2, 05/12/2026).
 *
 * Đây là dạng "phẳng" của sơ đồ — đúng 1-1 với cột DB — dùng cho:
 * PUT /api/projects/[id]/graph (tự lưu), mẫu kiến trúc, nhập/xuất JSON,
 * kiểm tra kiến trúc, xuất Markdown/Mermaid.
 *
 * Mọi trường mới của v2 đều optional khi nhận vào (client cũ vẫn lưu được).
 */
import { z } from "zod";
import type { EdgeKind, EdgeStyle, NodeStatus, PortSide } from "./node-types";

export interface GraphNode {
  id: string;
  type: string;
  label: string;
  positionX: number;
  positionY: number;
  annotation: string | null;
  description: string;
  status: NodeStatus;
  color: string | null;
  /** Chỉ node khung (group) mới có kích thước lưu lại. */
  width: number | null;
  height: number | null;
  /** Node khung chứa node này; vị trí khi đó là tương đối với khung. */
  parentId: string | null;
  tags: string[];
  tech: string;
}

export interface GraphEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceSide: PortSide;
  targetSide: PortSide;
  edgeStyle: EdgeStyle;
  kind: EdgeKind;
  animated: boolean;
  label: string;
  annotation: string | null;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export const MAX_NODES = 2000;
export const MAX_EDGES = 5000;

const sideSchema = z.enum(["top", "right", "bottom", "left"]);
const styleSchema = z.enum(["bezier", "step", "straight"]);
const kindSchema = z.enum(["flow", "control", "tool-call", "async", "memory", "depends"]);
const statusSchema = z.enum(["idea", "planned", "building", "done", "risk"]);
const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Màu phải dạng #RRGGBB");

export const graphNodeInputSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.string().min(1).max(40),
  label: z.string().max(500),
  positionX: z.number().finite(),
  positionY: z.number().finite(),
  annotation: z.string().max(4000).nullish(),
  description: z.string().max(8000).optional(),
  status: statusSchema.optional(),
  color: colorSchema.nullish(),
  width: z.number().finite().min(40).max(20000).nullish(),
  height: z.number().finite().min(40).max(20000).nullish(),
  parentId: z.string().max(64).nullish(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  tech: z.string().max(200).optional(),
});

export const graphEdgeInputSchema = z.object({
  id: z.string().min(1).max(64),
  sourceNodeId: z.string().min(1).max(64),
  targetNodeId: z.string().min(1).max(64),
  sourceSide: sideSchema,
  targetSide: sideSchema,
  edgeStyle: styleSchema,
  kind: kindSchema.optional(),
  animated: z.boolean().optional(),
  label: z.string().max(200),
  annotation: z.string().max(4000).nullish(),
});

export const graphInputSchema = z.object({
  nodes: z.array(graphNodeInputSchema).max(MAX_NODES),
  edges: z.array(graphEdgeInputSchema).max(MAX_EDGES),
});

export type GraphInput = z.infer<typeof graphInputSchema>;

/** Điền giá trị mặc định cho các trường v2 còn thiếu. */
export function normalizeGraph(input: GraphInput): Graph {
  const nodeIds = new Set(input.nodes.map((n) => n.id));
  const groupIds = new Set(input.nodes.filter((n) => n.type === "group").map((n) => n.id));
  const nodes: GraphNode[] = input.nodes.map((n) => ({
    id: n.id,
    type: n.type,
    label: n.label,
    positionX: n.positionX,
    positionY: n.positionY,
    annotation: n.annotation?.trim() ? n.annotation : null,
    description: n.description ?? "",
    status: n.status ?? "idea",
    color: n.color ?? null,
    width: n.width ?? null,
    height: n.height ?? null,
    // Chỉ chấp nhận cha là node khung có thật, và không tự làm cha mình.
    parentId:
      n.parentId && n.parentId !== n.id && groupIds.has(n.parentId) ? n.parentId : null,
    tags: dedupeTags(n.tags ?? []),
    tech: n.tech ?? "",
  }));
  const edges: GraphEdge[] = input.edges
    .filter((e) => nodeIds.has(e.sourceNodeId) && nodeIds.has(e.targetNodeId))
    .map((e) => ({
      id: e.id,
      sourceNodeId: e.sourceNodeId,
      targetNodeId: e.targetNodeId,
      sourceSide: e.sourceSide,
      targetSide: e.targetSide,
      edgeStyle: e.edgeStyle,
      kind: e.kind ?? "flow",
      animated: e.animated ?? false,
      label: e.label,
      annotation: e.annotation?.trim() ? e.annotation : null,
    }));
  return { nodes: breakParentCycles(nodes), edges };
}

export function dedupeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const t = raw.trim();
    const key = t.toLowerCase();
    if (!t || seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

/** Tách chuỗi "a, b, c" thành tag. */
export function parseTags(text: string): string[] {
  return dedupeTags(text.split(/[,;\n]/).map((t) => t.slice(0, 40))).slice(0, 20);
}

/**
 * Khung lồng khung tạo vòng (A trong B, B trong A) → cắt liên kết cha để
 * React Flow không lặp vô hạn khi tính vị trí tuyệt đối.
 */
export function breakParentCycles(nodes: GraphNode[]): GraphNode[] {
  const parentOf = new Map(nodes.map((n) => [n.id, n.parentId]));
  const broken = new Set<string>();
  for (const n of nodes) {
    const seen = new Set<string>([n.id]);
    let cur = parentOf.get(n.id) ?? null;
    while (cur) {
      if (seen.has(cur)) {
        broken.add(n.id);
        parentOf.set(n.id, null);
        break;
      }
      seen.add(cur);
      cur = parentOf.get(cur) ?? null;
    }
  }
  return nodes.map((n) => (broken.has(n.id) ? { ...n, parentId: null } : n));
}

/**
 * Sắp node sao cho cha luôn đứng trước con (React Flow yêu cầu thứ tự này,
 * và chèn DB theo thứ tự này cho khóa ngoại parent_id).
 */
export function sortParentsFirst<T extends { id: string; parentId?: string | null }>(
  nodes: T[],
): T[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const depth = (n: T): number => {
    let d = 0;
    let cur = n.parentId ? byId.get(n.parentId) : undefined;
    const seen = new Set<string>();
    while (cur && !seen.has(cur.id) && d < 50) {
      seen.add(cur.id);
      d += 1;
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    return d;
  };
  return nodes
    .map((n, i) => ({ n, i, d: depth(n) }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .map((x) => x.n);
}

/** Vị trí tuyệt đối của node (cộng dồn vị trí các khung cha). */
export function absolutePosition(
  node: Pick<GraphNode, "positionX" | "positionY" | "parentId">,
  byId: Map<string, Pick<GraphNode, "positionX" | "positionY" | "parentId">>,
): { x: number; y: number } {
  let x = node.positionX;
  let y = node.positionY;
  let parentId = node.parentId;
  let guard = 0;
  while (parentId && guard < 50) {
    const p = byId.get(parentId);
    if (!p) break;
    x += p.positionX;
    y += p.positionY;
    parentId = p.parentId;
    guard += 1;
  }
  return { x, y };
}
