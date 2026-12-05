/**
 * Xuất / nhập sơ đồ dạng JSON — định dạng để AI đọc là hiểu ngay, không
 * cần ảnh. Định dạng `cola-thinking-diagram`:
 *
 * - v1 (04/12): node (id, type, label, vị trí, chú thích), dây (from/to kèm
 *   nhãn 2 đầu, phía nối, kiểu dây, nhãn, chú thích).
 * - v2 (05/12): thêm nhóm loại node, mô tả, công nghệ, trạng thái, tag,
 *   khung cha (group), loại liên kết của dây (flow/control/tool-call/…),
 *   và bảng chú giải để AI hiểu ký hiệu.
 *
 * `position` luôn là vị trí TUYỆT ĐỐI trên canvas (dễ đọc cho AI).
 * Nhập lại nhận cả v1 và v2.
 */
import {
  EDGE_KINDS,
  NODE_STATUSES,
  getEdgeKind,
  getNodeStatus,
  getNodeType,
  type EdgeKind,
  type EdgeStyle,
  type NodeStatus,
  type PortSide,
} from "./node-types";
import {
  absolutePosition,
  graphInputSchema,
  normalizeGraph,
  type Graph,
  type GraphEdge,
  type GraphNode,
} from "./graph";

export interface ExportNode {
  id: string;
  type: string;
  typeLabel: string;
  category: string;
  label: string;
  description: string;
  tech: string;
  status: NodeStatus;
  statusLabel: string;
  tags: string[];
  parentId: string | null;
  parentLabel: string | null;
  position: { x: number; y: number };
  size: { width: number; height: number } | null;
  color: string | null;
  annotation: string | null;
}

export interface ExportEdge {
  id: string;
  from: { nodeId: string; nodeLabel: string; side: PortSide };
  to: { nodeId: string; nodeLabel: string; side: PortSide };
  kind: EdgeKind;
  kindLabel: string;
  style: EdgeStyle;
  animated: boolean;
  label: string;
  annotation: string | null;
}

export interface DiagramExport {
  format: "cola-thinking-diagram";
  version: 2;
  exportedAt: string;
  project: { id: string; name: string };
  legend: {
    edgeKinds: { key: EdgeKind; label: string; meaning: string }[];
    statuses: { key: NodeStatus; label: string }[];
  };
  nodes: ExportNode[];
  edges: ExportEdge[];
  stats: { nodeCount: number; edgeCount: number };
}

/** Dựng object xuất JSON từ sơ đồ (đã kèm chú thích). */
export function buildDiagramExport(
  project: { id: string; name: string },
  graph: Graph,
  exportedAt: Date = new Date(),
): DiagramExport {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  return {
    format: "cola-thinking-diagram",
    version: 2,
    exportedAt: exportedAt.toISOString(),
    project: { id: project.id, name: project.name },
    legend: {
      edgeKinds: EDGE_KINDS.map((k) => ({ key: k.key, label: k.label, meaning: k.hint })),
      statuses: NODE_STATUSES.map((s) => ({ key: s.key, label: s.label })),
    },
    nodes: graph.nodes.map((n) => {
      const def = getNodeType(n.type);
      const parent = n.parentId ? byId.get(n.parentId) : undefined;
      return {
        id: n.id,
        type: n.type,
        typeLabel: def.label,
        category: def.category,
        label: n.label,
        description: n.description,
        tech: n.tech,
        status: n.status,
        statusLabel: getNodeStatus(n.status).label,
        tags: n.tags,
        parentId: parent ? parent.id : null,
        parentLabel: parent ? parent.label : null,
        position: absolutePosition(n, byId),
        size: n.width && n.height ? { width: n.width, height: n.height } : null,
        color: n.color,
        annotation: n.annotation,
      };
    }),
    edges: graph.edges.map((e) => ({
      id: e.id,
      from: {
        nodeId: e.sourceNodeId,
        nodeLabel: byId.get(e.sourceNodeId)?.label ?? "",
        side: e.sourceSide,
      },
      to: {
        nodeId: e.targetNodeId,
        nodeLabel: byId.get(e.targetNodeId)?.label ?? "",
        side: e.targetSide,
      },
      kind: e.kind,
      kindLabel: getEdgeKind(e.kind).label,
      style: e.edgeStyle,
      animated: e.animated,
      label: e.label,
      annotation: e.annotation,
    })),
    stats: { nodeCount: graph.nodes.length, edgeCount: graph.edges.length },
  };
}

/**
 * Kiểm tra một bản JSON xuất có đúng định dạng không (v1 hoặc v2).
 * Trả về danh sách lỗi, rỗng = hợp lệ.
 */
export function validateDiagramExport(data: unknown): string[] {
  const errors: string[] = [];
  if (typeof data !== "object" || data === null) return ["dữ liệu không phải object"];
  const d = data as Record<string, unknown>;
  if (d.format !== "cola-thinking-diagram") errors.push("format phải là cola-thinking-diagram");
  if (d.version !== 1 && d.version !== 2) errors.push("version phải là 1 hoặc 2");
  if (!Array.isArray(d.nodes)) errors.push("thiếu mảng nodes");
  if (!Array.isArray(d.edges)) errors.push("thiếu mảng edges");
  const nodeIds = new Set<string>();
  if (Array.isArray(d.nodes)) {
    for (const n of d.nodes as Record<string, unknown>[]) {
      if (typeof n?.id !== "string") errors.push("node thiếu id");
      else nodeIds.add(n.id);
      if (typeof n?.label !== "string") errors.push(`node ${String(n?.id)} thiếu label`);
    }
  }
  if (Array.isArray(d.edges)) {
    for (const e of d.edges as Record<string, unknown>[]) {
      const from = e?.from as Record<string, unknown> | undefined;
      const to = e?.to as Record<string, unknown> | undefined;
      if (!from || typeof from.nodeId !== "string" || !nodeIds.has(from.nodeId)) {
        errors.push(`dây ${String(e?.id)} trỏ từ node không tồn tại`);
      }
      if (!to || typeof to.nodeId !== "string" || !nodeIds.has(to.nodeId)) {
        errors.push(`dây ${String(e?.id)} trỏ tới node không tồn tại`);
      }
    }
  }
  return errors;
}

const SIDES = new Set(["top", "right", "bottom", "left"]);
const asSide = (v: unknown, fallback: PortSide): PortSide =>
  typeof v === "string" && SIDES.has(v) ? (v as PortSide) : fallback;
const asString = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const asNumber = (v: unknown, fallback = 0): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/**
 * Đọc file JSON đã xuất (v1/v2) thành sơ đồ để nạp lên canvas.
 * Ném Error (thông báo tiếng Việt) nếu file không hợp lệ.
 */
export function parseDiagramImport(data: unknown): Graph {
  const errors = validateDiagramExport(data);
  if (errors.length > 0) throw new Error(`File không hợp lệ: ${errors.slice(0, 3).join("; ")}`);
  const d = data as { nodes: Record<string, unknown>[]; edges: Record<string, unknown>[] };

  // Vị trí trong file là tuyệt đối → đổi về tương đối với khung cha.
  const absById = new Map<string, { x: number; y: number }>();
  for (const n of d.nodes) {
    const p = (n.position ?? {}) as Record<string, unknown>;
    absById.set(String(n.id), { x: asNumber(p.x), y: asNumber(p.y) });
  }
  const nodes = d.nodes.map((n) => {
    const id = String(n.id);
    const abs = absById.get(id)!;
    const parentId = typeof n.parentId === "string" && absById.has(n.parentId) ? n.parentId : null;
    const parentAbs = parentId ? absById.get(parentId)! : { x: 0, y: 0 };
    const size = (n.size ?? null) as Record<string, unknown> | null;
    return {
      id,
      type: asString(n.type, "ghi-chu").slice(0, 40) || "ghi-chu",
      label: asString(n.label).slice(0, 500),
      positionX: abs.x - parentAbs.x,
      positionY: abs.y - parentAbs.y,
      annotation: typeof n.annotation === "string" ? n.annotation.slice(0, 4000) : null,
      description: asString(n.description).slice(0, 8000),
      status: NODE_STATUSES.some((s) => s.key === n.status) ? (n.status as NodeStatus) : undefined,
      color: typeof n.color === "string" && /^#[0-9a-fA-F]{6}$/.test(n.color) ? n.color : null,
      width: size ? Math.max(40, asNumber(size.width, 400)) : null,
      height: size ? Math.max(40, asNumber(size.height, 300)) : null,
      parentId,
      tags: Array.isArray(n.tags)
        ? (n.tags as unknown[]).filter((t): t is string => typeof t === "string").slice(0, 20).map((t) => t.slice(0, 40))
        : [],
      tech: asString(n.tech).slice(0, 200),
    };
  });
  const edges = d.edges.map((e, i) => {
    const from = e.from as Record<string, unknown>;
    const to = e.to as Record<string, unknown>;
    const style = asString(e.style, "bezier");
    return {
      id: asString(e.id, `e${i}`) || `e${i}`,
      sourceNodeId: String(from.nodeId),
      targetNodeId: String(to.nodeId),
      sourceSide: asSide(from.side, "right"),
      targetSide: asSide(to.side, "left"),
      edgeStyle: (["bezier", "step", "straight"].includes(style) ? style : "bezier") as EdgeStyle,
      kind: EDGE_KINDS.some((k) => k.key === e.kind) ? (e.kind as EdgeKind) : undefined,
      animated: e.animated === true,
      label: asString(e.label).slice(0, 200),
      annotation: typeof e.annotation === "string" ? e.annotation.slice(0, 4000) : null,
    };
  });
  const parsed = graphInputSchema.safeParse({ nodes, edges });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`File không hợp lệ: ${issue?.path.join(".")} ${issue?.message ?? ""}`.trim());
  }
  return normalizeGraph(parsed.data);
}

export type { Graph, GraphEdge, GraphNode };
