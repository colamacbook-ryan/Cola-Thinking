import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  edgeAnnotations,
  edges,
  nodeAnnotations,
  nodes,
  projects,
} from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { canAccessProject } from "@/lib/access";
import { buildDiagramExport } from "@/lib/export-json";

/**
 * GET /api/projects/[id]/export — tải file JSON mô tả sơ đồ chính xác 100%
 * (nodes, edges có hướng kèm nhãn 2 đầu, phía nối, kiểu dây, vị trí,
 * chú thích) để AI đọc là hiểu ngay sơ đồ, không cần chụp ảnh.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  const id = (await params).id;
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  const project = rows[0];
  if (!project) {
    return NextResponse.json({ error: "Không tìm thấy dự án." }, { status: 404 });
  }
  if (!canAccessProject(user, project.ownerId)) {
    return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
  }
  const [nodeRows, edgeRows] = await Promise.all([
    db.select().from(nodes).where(eq(nodes.projectId, id)),
    db.select().from(edges).where(eq(edges.projectId, id)),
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

  const payload = buildDiagramExport(
    { id: project.id, name: project.name },
    nodeRows.map((n) => ({
      id: n.id,
      type: n.type,
      label: n.label,
      positionX: n.positionX,
      positionY: n.positionY,
      annotation: nodeNoteById.get(n.id) ?? null,
    })),
    edgeRows.map((e) => ({
      id: e.id,
      sourceNodeId: e.sourceNodeId,
      targetNodeId: e.targetNodeId,
      sourceSide: e.sourceSide as "top" | "right" | "bottom" | "left",
      targetSide: e.targetSide as "top" | "right" | "bottom" | "left",
      edgeStyle: e.edgeStyle as "bezier" | "step" | "straight",
      label: e.label,
      annotation: edgeNoteById.get(e.id) ?? null,
    })),
  );
  return NextResponse.json(payload, {
    headers: {
      "Content-Disposition": `attachment; filename="cola-thinking-${project.id}.json"`,
    },
  });
}
