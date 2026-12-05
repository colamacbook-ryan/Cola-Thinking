/**
 * Chuyển đổi giữa sơ đồ phẳng (Graph — 1-1 với DB) và node/dây của React
 * Flow. Không import runtime của React Flow để dùng được ở server component.
 */
import type { Edge as RFEdge, Node as RFNode } from "@xyflow/react";
import type { Graph, GraphEdge, GraphNode } from "./graph";
import { sortParentsFirst } from "./graph";
import type { EdgeKind, EdgeStyle, NodeStatus, PortSide } from "./node-types";

export type ColaNodeData = {
  label: string;
  nodeType: string;
  annotation: string | null;
  description: string;
  status: NodeStatus;
  color: string | null;
  tags: string[];
  tech: string;
  /** UI tạm (không lưu): bong bóng chú thích đang mở. */
  showNote?: boolean;
  /** UI tạm (không lưu): vừa tạo → mở ô sửa chữ ngay. */
  autoEdit?: boolean;
  /** UI tạm (không lưu): làm mờ khi đang lọc/tìm. */
  dimmed?: boolean;
};

export type ColaRFType = "cola" | "group" | "sticky";
export type ColaNode = RFNode<ColaNodeData, ColaRFType>;

export type ColaEdgeData = {
  edgeStyle: EdgeStyle;
  kind: EdgeKind;
  animated: boolean;
  label: string;
  annotation: string | null;
  /** UI tạm: độ xòe khi nhiều dây song song. */
  fanOffset: number;
  showNote?: boolean;
};

export type ColaEdge = RFEdge<ColaEdgeData, "cola">;

export const DEFAULT_GROUP_SIZE = { width: 520, height: 320 };

export function rfTypeFor(nodeType: string): ColaRFType {
  if (nodeType === "group") return "group";
  if (nodeType === "sticky") return "sticky";
  return "cola";
}

export function graphNodeToFlow(n: GraphNode): ColaNode {
  const type = rfTypeFor(n.type);
  const node: ColaNode = {
    id: n.id,
    type,
    position: { x: n.positionX, y: n.positionY },
    data: {
      label: n.label,
      nodeType: n.type,
      annotation: n.annotation,
      description: n.description,
      status: n.status,
      color: n.color,
      tags: n.tags,
      tech: n.tech,
    },
  };
  if (n.parentId) node.parentId = n.parentId;
  if (type === "group") {
    node.width = n.width ?? DEFAULT_GROUP_SIZE.width;
    node.height = n.height ?? DEFAULT_GROUP_SIZE.height;
  }
  return node;
}

export function graphEdgeToFlow(e: GraphEdge): ColaEdge {
  return {
    id: e.id,
    source: e.sourceNodeId,
    target: e.targetNodeId,
    sourceHandle: `${e.sourceSide}-source`,
    targetHandle: `${e.targetSide}-target`,
    type: "cola",
    data: {
      edgeStyle: e.edgeStyle,
      kind: e.kind,
      animated: e.animated,
      label: e.label,
      annotation: e.annotation,
      fanOffset: 0,
    },
  };
}

export function graphToFlow(graph: Graph): { nodes: ColaNode[]; edges: ColaEdge[] } {
  return {
    nodes: sortParentsFirst(graph.nodes).map(graphNodeToFlow),
    edges: graph.edges.map(graphEdgeToFlow),
  };
}

function sideOf(handle: string | null | undefined, fallback: PortSide): PortSide {
  const side = (handle ?? "").split("-")[0];
  return side === "top" || side === "right" || side === "bottom" || side === "left"
    ? side
    : fallback;
}

export function flowNodeToGraph(n: ColaNode): GraphNode {
  const isGroup = n.data.nodeType === "group";
  return {
    id: n.id,
    type: n.data.nodeType,
    label: n.data.label,
    positionX: n.position.x,
    positionY: n.position.y,
    annotation: n.data.annotation?.trim() ? n.data.annotation : null,
    description: n.data.description ?? "",
    status: n.data.status ?? "idea",
    color: n.data.color ?? null,
    width: isGroup ? (n.width ?? n.measured?.width ?? DEFAULT_GROUP_SIZE.width) : null,
    height: isGroup ? (n.height ?? n.measured?.height ?? DEFAULT_GROUP_SIZE.height) : null,
    parentId: n.parentId ?? null,
    tags: n.data.tags ?? [],
    tech: n.data.tech ?? "",
  };
}

export function flowEdgeToGraph(e: ColaEdge): GraphEdge {
  const d = e.data;
  return {
    id: e.id,
    sourceNodeId: e.source,
    targetNodeId: e.target,
    sourceSide: sideOf(e.sourceHandle, "right"),
    targetSide: sideOf(e.targetHandle, "left"),
    edgeStyle: d?.edgeStyle ?? "bezier",
    kind: d?.kind ?? "flow",
    animated: d?.animated ?? false,
    label: d?.label ?? "",
    annotation: d?.annotation?.trim() ? d.annotation : null,
  };
}

export function flowToGraph(nodes: ColaNode[], edges: ColaEdge[]): Graph {
  return { nodes: nodes.map(flowNodeToGraph), edges: edges.map(flowEdgeToGraph) };
}

export function fullEdgeData(e: ColaEdge): ColaEdgeData {
  return {
    edgeStyle: e.data?.edgeStyle ?? "bezier",
    kind: e.data?.kind ?? "flow",
    animated: e.data?.animated ?? false,
    label: e.data?.label ?? "",
    annotation: e.data?.annotation ?? null,
    fanOffset: e.data?.fanOffset ?? 0,
    showNote: e.data?.showNote ?? false,
  };
}
