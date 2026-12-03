/**
 * Xuất sơ đồ ra JSON — định dạng để AI đọc là hiểu ngay, không cần ảnh.
 *
 * Cấu trúc: project (id, name), nodes (id, type, label, x, y, annotation),
 * edges (id, from, to, fromSide, toSide, style, label, annotation).
 * Mỗi dây ghi rõ nhãn 2 đầu + phía nối + kiểu dây, nên AI suy ra được
 * luồng mà không cần xem hình.
 */
import { getNodeType, type EdgeStyle, type PortSide } from "./node-types";

export interface ExportNode {
  id: string;
  type: string;
  typeLabel: string;
  label: string;
  position: { x: number; y: number };
  annotation: string | null;
}

export interface ExportEdge {
  id: string;
  from: { nodeId: string; nodeLabel: string; side: PortSide };
  to: { nodeId: string; nodeLabel: string; side: PortSide };
  style: EdgeStyle;
  label: string;
  annotation: string | null;
}

export interface DiagramExport {
  format: "cola-thinking-diagram";
  version: 1;
  exportedAt: string;
  project: { id: string; name: string };
  nodes: ExportNode[];
  edges: ExportEdge[];
  stats: { nodeCount: number; edgeCount: number };
}

export interface ExportInputNode {
  id: string;
  type: string;
  label: string;
  positionX: number;
  positionY: number;
  annotation?: string | null;
}

export interface ExportInputEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceSide: PortSide;
  targetSide: PortSide;
  edgeStyle: EdgeStyle;
  label: string;
  annotation?: string | null;
}

/** Dựng object xuất JSON từ dữ liệu DB (nodes/edges đã kèm chú thích). */
export function buildDiagramExport(
  project: { id: string; name: string },
  inputNodes: ExportInputNode[],
  inputEdges: ExportInputEdge[],
  exportedAt: Date = new Date(),
): DiagramExport {
  const labelById = new Map(inputNodes.map((n) => [n.id, n.label]));
  return {
    format: "cola-thinking-diagram",
    version: 1,
    exportedAt: exportedAt.toISOString(),
    project: { id: project.id, name: project.name },
    nodes: inputNodes.map((n) => ({
      id: n.id,
      type: n.type,
      typeLabel: getNodeType(n.type).label,
      label: n.label,
      position: { x: n.positionX, y: n.positionY },
      annotation: n.annotation ?? null,
    })),
    edges: inputEdges.map((e) => ({
      id: e.id,
      from: {
        nodeId: e.sourceNodeId,
        nodeLabel: labelById.get(e.sourceNodeId) ?? "",
        side: e.sourceSide,
      },
      to: {
        nodeId: e.targetNodeId,
        nodeLabel: labelById.get(e.targetNodeId) ?? "",
        side: e.targetSide,
      },
      style: e.edgeStyle,
      label: e.label,
      annotation: e.annotation ?? null,
    })),
    stats: { nodeCount: inputNodes.length, edgeCount: inputEdges.length },
  };
}

/**
 * Kiểm tra một bản JSON xuất có đúng định dạng không (dùng khi đọc lại
 * file JSON do người khác/AI đưa vào). Trả về danh sách lỗi, rỗng = hợp lệ.
 */
export function validateDiagramExport(data: unknown): string[] {
  const errors: string[] = [];
  if (typeof data !== "object" || data === null) return ["dữ liệu không phải object"];
  const d = data as Record<string, unknown>;
  if (d.format !== "cola-thinking-diagram") errors.push("format phải là cola-thinking-diagram");
  if (d.version !== 1) errors.push("version phải là 1");
  if (!Array.isArray(d.nodes)) errors.push("thiếu mảng nodes");
  if (!Array.isArray(d.edges)) errors.push("thiếu mảng edges");
  const nodeIds = new Set<string>();
  if (Array.isArray(d.nodes)) {
    for (const n of d.nodes as Record<string, unknown>[]) {
      if (typeof n.id !== "string") errors.push("node thiếu id");
      else nodeIds.add(n.id);
      if (typeof n.label !== "string") errors.push(`node ${String(n.id)} thiếu label`);
    }
  }
  if (Array.isArray(d.edges)) {
    for (const e of d.edges as Record<string, unknown>[]) {
      const from = e.from as Record<string, unknown> | undefined;
      const to = e.to as Record<string, unknown> | undefined;
      if (!from || typeof from.nodeId !== "string" || !nodeIds.has(from.nodeId)) {
        errors.push(`dây ${String(e.id)} trỏ từ node không tồn tại`);
      }
      if (!to || typeof to.nodeId !== "string" || !nodeIds.has(to.nodeId)) {
        errors.push(`dây ${String(e.id)} trỏ tới node không tồn tại`);
      }
    }
  }
  return errors;
}
