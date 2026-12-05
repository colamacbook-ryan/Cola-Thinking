/**
 * Thao tác thuần trên sơ đồ phẳng (Graph) cho editor: sao chép/dán, chèn
 * mẫu, đặt nhánh con kiểu mindmap. Thuần hàm để test được.
 */
import type { Graph, GraphEdge, GraphNode } from "./graph";
import { absolutePosition, sortParentsFirst } from "./graph";
import { isGroupType, type EdgeKind } from "./node-types";

export const CARD_W = 220;
export const CARD_H = 76;

export interface Size {
  width: number;
  height: number;
}

export function defaultSizeOf(n: GraphNode): Size {
  if (isGroupType(n.type)) return { width: n.width ?? 520, height: n.height ?? 320 };
  if (n.type === "sticky") return { width: 200, height: 120 };
  return { width: CARD_W, height: CARD_H };
}

/**
 * Lấy sơ đồ con gồm các node đã chọn (+ node con của khung đã chọn) và
 * dây giữa chúng. Node mà khung cha không nằm trong vùng chọn được tách
 * khỏi khung (vị trí đổi sang tuyệt đối).
 */
export function extractSubgraph(graph: Graph, selectedIds: Iterable<string>): Graph {
  const picked = new Set(selectedIds);
  // Kéo theo con cháu của khung được chọn.
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of graph.nodes) {
      if (n.parentId && picked.has(n.parentId) && !picked.has(n.id)) {
        picked.add(n.id);
        grew = true;
      }
    }
  }
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const nodes = graph.nodes
    .filter((n) => picked.has(n.id))
    .map((n) => {
      if (n.parentId && !picked.has(n.parentId)) {
        const abs = absolutePosition(n, byId);
        return { ...n, parentId: null, positionX: abs.x, positionY: abs.y };
      }
      return n;
    });
  const edges = graph.edges.filter((e) => picked.has(e.sourceNodeId) && picked.has(e.targetNodeId));
  return { nodes: sortParentsFirst(nodes), edges };
}

/** Đổi toàn bộ id (node, dây, parentId) bằng id mới từ `newId`. */
export function remapIds(graph: Graph, newId: () => string): Graph {
  const map = new Map<string, string>();
  for (const n of graph.nodes) map.set(n.id, newId());
  return {
    nodes: graph.nodes.map((n) => ({
      ...n,
      id: map.get(n.id)!,
      parentId: n.parentId ? (map.get(n.parentId) ?? null) : null,
    })),
    edges: graph.edges
      .filter((e) => map.has(e.sourceNodeId) && map.has(e.targetNodeId))
      .map((e) => ({
        ...e,
        id: newId(),
        sourceNodeId: map.get(e.sourceNodeId)!,
        targetNodeId: map.get(e.targetNodeId)!,
      })),
  };
}

/** Khung bao (tọa độ tuyệt đối) của các node cấp cao nhất. */
export function graphBounds(
  graph: Graph,
  sizeOf: (n: GraphNode) => Size = defaultSizeOf,
): { x: number; y: number; width: number; height: number } | null {
  const top = graph.nodes.filter((n) => !n.parentId);
  if (top.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of top) {
    const s = sizeOf(n);
    minX = Math.min(minX, n.positionX);
    minY = Math.min(minY, n.positionY);
    maxX = Math.max(maxX, n.positionX + s.width);
    maxY = Math.max(maxY, n.positionY + s.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Dịch các node cấp cao nhất (node trong khung đi theo khung). */
export function translateGraph(graph: Graph, dx: number, dy: number): Graph {
  return {
    nodes: graph.nodes.map((n) =>
      n.parentId ? n : { ...n, positionX: n.positionX + dx, positionY: n.positionY + dy },
    ),
    edges: graph.edges,
  };
}

/**
 * Chuẩn bị một sơ đồ (mẫu / clipboard / file nhập) để chèn vào canvas:
 * đổi id mới, dời góc trên-trái tới `at`.
 */
export function prepareInsert(
  incoming: Graph,
  at: { x: number; y: number },
  newId: () => string,
): Graph {
  const fresh = remapIds(incoming, newId);
  const b = graphBounds(fresh);
  if (!b) return fresh;
  return translateGraph(fresh, at.x - b.x, at.y - b.y);
}

/**
 * Vị trí cho nhánh con mới (phím Tab kiểu mindmap): bên phải node cha,
 * xếp dưới các con đã có. Trả về vị trí cùng hệ tọa độ với node cha.
 */
export function childPosition(
  parent: Pick<GraphNode, "positionX" | "positionY">,
  parentSize: Size,
  existingChildren: Pick<GraphNode, "positionX" | "positionY">[],
  childSize: Size = { width: CARD_W, height: CARD_H },
  gapX = 90,
  gapY = 24,
): { x: number; y: number } {
  const x = parent.positionX + parentSize.width + gapX;
  if (existingChildren.length === 0) {
    return { x, y: parent.positionY + (parentSize.height - childSize.height) / 2 };
  }
  const lowest = Math.max(...existingChildren.map((c) => c.positionY));
  return { x, y: lowest + childSize.height + gapY };
}

const AGENTISH = new Set(["agent", "orchestrator", "planner", "ai"]);
const TOOLISH = new Set(["tool", "mcp", "browser", "sandbox", "http-api", "webhook"]);
const STOREISH = new Set(["memory", "vector-db", "rag", "knowledge", "cache", "du-lieu", "luu-tru"]);
const ASYNCISH = new Set(["queue", "scheduler", "webhook", "kich-hoat"]);
const DEPENDISH = new Set(["secret", "auth"]);

/**
 * Đoán loại liên kết khi người dùng nối 2 node — để dây có màu/nét đúng
 * ngay, đỡ phải chỉnh tay. Người dùng vẫn đổi được trong panel.
 */
export function inferEdgeKind(sourceType: string, targetType: string): EdgeKind {
  if (DEPENDISH.has(targetType)) return "depends";
  if (sourceType === "prompt") return "depends";
  if (sourceType === "orchestrator" && AGENTISH.has(targetType)) return "control";
  if (AGENTISH.has(sourceType) && (targetType === "llm" || targetType === "model-router")) return "control";
  if (AGENTISH.has(sourceType) && TOOLISH.has(targetType)) return "tool-call";
  if (STOREISH.has(targetType) || STOREISH.has(sourceType)) return "memory";
  if (ASYNCISH.has(sourceType) || targetType === "queue") return "async";
  if (sourceType === "human" || targetType === "human") return "control";
  // Kế hoạch: người/đội phụ trách việc; rủi ro/giả thuyết là quan hệ phụ thuộc.
  if ((sourceType === "vai-tro" || sourceType === "doi-nhom") && targetType !== "vai-tro") return "control";
  if (sourceType === "rui-ro" || targetType === "rui-ro") return "depends";
  return "flow";
}

export interface BoxNode {
  id: string;
  type?: string;
  parentId?: string;
  position: { x: number; y: number };
  width?: number;
  height?: number;
}

export const GROUP_PAD = { side: 30, top: 56, bottom: 30 };

/**
 * Nới vùng (group) cho vừa node con: node con tràn phải/dưới thì vùng to
 * ra; tràn trái/trên thì dời vùng và bù vị trí node con (node con đứng yên
 * trên màn hình). Không bao giờ thu nhỏ vùng. Vùng lồng nhau xử lý từ
 * trong ra ngoài.
 */
export function fitGroupsToChildren<T extends BoxNode>(nodes: T[], sizeOf: (n: T) => Size): T[] {
  const byId = new Map(nodes.map((n) => [n.id, { ...n }]));
  const depth = (n: BoxNode) => {
    let d = 0;
    let cur = n.parentId ? byId.get(n.parentId) : undefined;
    while (cur && d < 50) {
      d += 1;
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    return d;
  };
  const groups = [...byId.values()].filter((n) => n.type === "group").sort((a, b) => depth(b) - depth(a));
  let changed = false;
  for (const g of groups) {
    const kids = [...byId.values()].filter((n) => n.parentId === g.id);
    if (kids.length === 0) continue;
    const box = (k: T) => {
      const s = k.type === "group" ? { width: k.width ?? 0, height: k.height ?? 0 } : sizeOf(k);
      return { x: k.position.x, y: k.position.y, r: k.position.x + s.width, b: k.position.y + s.height };
    };
    const boxes = kids.map(box);
    const minX = Math.min(...boxes.map((b) => b.x));
    const minY = Math.min(...boxes.map((b) => b.y));
    const dx = minX < GROUP_PAD.side ? GROUP_PAD.side - minX : 0;
    const dy = minY < GROUP_PAD.top ? GROUP_PAD.top - minY : 0;
    if (dx || dy) {
      for (const k of kids) {
        byId.set(k.id, { ...byId.get(k.id)!, position: { x: k.position.x + dx, y: k.position.y + dy } });
      }
      g.position = { x: g.position.x - dx, y: g.position.y - dy };
      changed = true;
    }
    const maxR = Math.max(...boxes.map((b) => b.r)) + dx + GROUP_PAD.side;
    const maxB = Math.max(...boxes.map((b) => b.b)) + dy + GROUP_PAD.bottom;
    const width = Math.max(g.width ?? 0, maxR);
    const height = Math.max(g.height ?? 0, maxB);
    if (width !== g.width || height !== g.height) {
      g.width = width;
      g.height = height;
      changed = true;
    }
    byId.set(g.id, g);
  }
  if (!changed) return nodes;
  return nodes.map((n) => byId.get(n.id)!);
}

/** Các node con trực tiếp (theo dây đi ra) của một node. */
export function outgoingTargets(edges: GraphEdge[], nodeId: string): string[] {
  return edges.filter((e) => e.sourceNodeId === nodeId).map((e) => e.targetNodeId);
}

/** Node cha (theo dây đi vào đầu tiên) của một node, hoặc null. */
export function incomingSource(edges: GraphEdge[], nodeId: string): string | null {
  return edges.find((e) => e.targetNodeId === nodeId)?.sourceNodeId ?? null;
}
