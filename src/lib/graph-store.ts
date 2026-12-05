/**
 * Đọc / ghi toàn bộ sơ đồ của một dự án (server-only).
 *
 * Gom 1 chỗ cho: trang /project/[id], API graph (GET/PUT), API export,
 * tạo dự án từ mẫu. Trước v2 đoạn này bị lặp 3 nơi.
 */
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { edgeAnnotations, edges, nodeAnnotations, nodes, projects } from "@/db/schema";
import type { Graph, GraphEdge, GraphNode } from "./graph";
import { sortParentsFirst } from "./graph";
import type { EdgeKind, EdgeStyle, NodeStatus, PortSide } from "./node-types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function loadGraph(projectId: string): Promise<Graph> {
  const [nodeRows, edgeRows] = await Promise.all([
    db.select().from(nodes).where(eq(nodes.projectId, projectId)),
    db.select().from(edges).where(eq(edges.projectId, projectId)),
  ]);
  const nodeIds = nodeRows.map((n) => n.id);
  const edgeIds = edgeRows.map((e) => e.id);
  const [nodeNoteRows, edgeNoteRows] = await Promise.all([
    nodeIds.length > 0
      ? db.select().from(nodeAnnotations).where(inArray(nodeAnnotations.nodeId, nodeIds))
      : Promise.resolve([]),
    edgeIds.length > 0
      ? db.select().from(edgeAnnotations).where(inArray(edgeAnnotations.edgeId, edgeIds))
      : Promise.resolve([]),
  ]);
  const nodeNoteById = new Map(nodeNoteRows.map((a) => [a.nodeId, a.content]));
  const edgeNoteById = new Map(edgeNoteRows.map((a) => [a.edgeId, a.content]));

  const graphNodes: GraphNode[] = nodeRows.map((n) => ({
    id: n.id,
    type: n.type,
    label: n.label,
    positionX: n.positionX,
    positionY: n.positionY,
    annotation: nodeNoteById.get(n.id) ?? null,
    description: n.description,
    status: n.status as NodeStatus,
    color: n.color,
    width: n.width,
    height: n.height,
    parentId: n.parentId,
    tags: n.tags ?? [],
    tech: n.tech,
  }));
  const graphEdges: GraphEdge[] = edgeRows.map((e) => ({
    id: e.id,
    sourceNodeId: e.sourceNodeId,
    targetNodeId: e.targetNodeId,
    sourceSide: e.sourceSide as PortSide,
    targetSide: e.targetSide as PortSide,
    edgeStyle: e.edgeStyle as EdgeStyle,
    kind: e.kind as EdgeKind,
    animated: e.animated,
    label: e.label,
    annotation: edgeNoteById.get(e.id) ?? null,
  }));
  return { nodes: sortParentsFirst(graphNodes), edges: graphEdges };
}

/**
 * Đổi id không phải UUID (id tạm của client / mẫu) thành UUID mới, remap
 * dây + parentId theo. Trả về sơ đồ chỉ còn id UUID hợp lệ.
 */
export function withUuidIds(graph: Graph): Graph {
  const idMap = new Map<string, string>();
  const mapId = (id: string) => {
    if (!idMap.has(id)) idMap.set(id, UUID_RE.test(id) ? id : randomUUID());
    return idMap.get(id)!;
  };
  const nodeList = graph.nodes.map((n) => ({ ...n, id: mapId(n.id) }));
  const known = new Set(nodeList.map((n) => n.id));
  return {
    nodes: nodeList.map((n, i) => {
      const parent = graph.nodes[i].parentId;
      const mapped = parent ? idMap.get(parent) : undefined;
      return { ...n, parentId: mapped && known.has(mapped) ? mapped : null };
    }),
    edges: graph.edges
      .filter((e) => idMap.has(e.sourceNodeId) && idMap.has(e.targetNodeId))
      .map((e) => ({
        ...e,
        id: UUID_RE.test(e.id) ? e.id : randomUUID(),
        sourceNodeId: idMap.get(e.sourceNodeId)!,
        targetNodeId: idMap.get(e.targetNodeId)!,
      })),
  };
}

/** Ghi đè toàn bộ sơ đồ trong 1 transaction (chú thích xóa theo CASCADE). */
export async function replaceGraph(tx: Tx, projectId: string, input: Graph): Promise<Graph> {
  const graph = withUuidIds(input);
  const ordered = sortParentsFirst(graph.nodes);
  await tx.delete(edges).where(eq(edges.projectId, projectId));
  await tx.delete(nodes).where(eq(nodes.projectId, projectId));
  if (ordered.length > 0) {
    await tx.insert(nodes).values(
      ordered.map((n) => ({
        id: n.id,
        projectId,
        type: n.type,
        label: n.label,
        positionX: n.positionX,
        positionY: n.positionY,
        description: n.description,
        status: n.status,
        color: n.color,
        width: n.width,
        height: n.height,
        parentId: n.parentId,
        tags: n.tags,
        tech: n.tech,
      })),
    );
    const notes = ordered
      .filter((n) => n.annotation)
      .map((n) => ({ nodeId: n.id, content: n.annotation! }));
    if (notes.length > 0) await tx.insert(nodeAnnotations).values(notes);
  }
  if (graph.edges.length > 0) {
    await tx.insert(edges).values(
      graph.edges.map((e) => ({
        id: e.id,
        projectId,
        sourceNodeId: e.sourceNodeId,
        targetNodeId: e.targetNodeId,
        sourceSide: e.sourceSide,
        targetSide: e.targetSide,
        edgeStyle: e.edgeStyle,
        kind: e.kind,
        animated: e.animated,
        label: e.label,
      })),
    );
    const notes = graph.edges
      .filter((e) => e.annotation)
      .map((e) => ({ edgeId: e.id, content: e.annotation! }));
    if (notes.length > 0) await tx.insert(edgeAnnotations).values(notes);
  }
  await tx.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, projectId));
  return graph;
}
