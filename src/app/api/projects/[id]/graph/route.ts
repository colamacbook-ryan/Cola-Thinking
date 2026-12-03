import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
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

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const sideSchema = z.enum(["top", "right", "bottom", "left"]);
const styleSchema = z.enum(["bezier", "step", "straight"]);

const graphSchema = z.object({
  nodes: z
    .array(
      z.object({
        id: z.string(),
        type: z.string().min(1).max(40),
        label: z.string().max(200),
        positionX: z.number().finite(),
        positionY: z.number().finite(),
        annotation: z.string().max(2000).optional(),
      }),
    )
    .max(2000),
  edges: z
    .array(
      z.object({
        id: z.string(),
        sourceNodeId: z.string(),
        targetNodeId: z.string(),
        sourceSide: sideSchema,
        targetSide: sideSchema,
        edgeStyle: styleSchema,
        label: z.string().max(200),
        annotation: z.string().max(2000).optional(),
      }),
    )
    .max(5000),
});

async function loadProject(id: string) {
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  return rows[0] ?? null;
}

async function requireAccess(id: string) {
  const user = await getSessionUser();
  if (!user) return { status: 401 as const, error: "Chưa đăng nhập." };
  const project = await loadProject(id);
  if (!project) return { status: 404 as const, error: "Không tìm thấy dự án." };
  if (!canAccessProject(user, project.ownerId)) {
    return { status: 403 as const, error: "Không có quyền." };
  }
  return { status: 200 as const, project };
}

/** GET /api/projects/[id]/graph — toàn bộ node/dây/chú thích của dự án. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const check = await requireAccess((await params).id);
  if (check.status !== 200) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }
  const projectId = check.project.id;
  const [nodeRows, edgeRows] = await Promise.all([
    db.select().from(nodes).where(eq(nodes.projectId, projectId)),
    db.select().from(edges).where(eq(edges.projectId, projectId)),
  ]);
  const nodeIds = nodeRows.map((n) => n.id);
  const edgeIds = edgeRows.map((e) => e.id);
  // Chú thích chỉ lấy của node/dây thuộc dự án này (lọc theo id đã có).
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
  return NextResponse.json({
    nodes: nodeRows.map((n) => ({ ...n, annotation: nodeNoteById.get(n.id) ?? null })),
    edges: edgeRows.map((e) => ({ ...e, annotation: edgeNoteById.get(e.id) ?? null })),
  });
}

/**
 * PUT /api/projects/[id]/graph — ghi đè toàn bộ sơ đồ (tự lưu của canvas).
 * Chạy trong 1 transaction: xóa dây/node cũ (chú thích xóa theo CASCADE),
 * chèn lại node/dây/chú thích mới. Id từ client nếu không phải UUID thì
 * được đổi thành UUID mới và dây được remap theo.
 */
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const check = await requireAccess((await params).id);
  if (check.status !== 200) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }
  const projectId = check.project.id;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body không phải JSON." }, { status: 400 });
  }
  const parsed = graphSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." },
      { status: 400 },
    );
  }

  const idMap = new Map<string, string>();
  const mapId = (clientId: string) => {
    if (!idMap.has(clientId)) {
      idMap.set(clientId, UUID_RE.test(clientId) ? clientId : randomUUID());
    }
    return idMap.get(clientId)!;
  };
  const newNodes = parsed.data.nodes.map((n) => ({
    id: mapId(n.id),
    projectId,
    type: n.type,
    label: n.label,
    positionX: n.positionX,
    positionY: n.positionY,
    annotation: n.annotation?.trim() ? n.annotation : null,
  }));
  const newEdges = parsed.data.edges
    .filter((e) => idMap.has(e.sourceNodeId) && idMap.has(e.targetNodeId))
    .map((e) => ({
      id: UUID_RE.test(e.id) ? e.id : randomUUID(),
      projectId,
      sourceNodeId: mapId(e.sourceNodeId),
      targetNodeId: mapId(e.targetNodeId),
      sourceSide: e.sourceSide,
      targetSide: e.targetSide,
      edgeStyle: e.edgeStyle,
      label: e.label,
      annotation: e.annotation?.trim() ? e.annotation : null,
    }));

  await db.transaction(async (tx) => {
    await tx.delete(edges).where(eq(edges.projectId, projectId));
    await tx.delete(nodes).where(eq(nodes.projectId, projectId));
    if (newNodes.length > 0) {
      await tx.insert(nodes).values(
        newNodes.map((n) => ({
          id: n.id,
          projectId: n.projectId,
          type: n.type,
          label: n.label,
          positionX: n.positionX,
          positionY: n.positionY,
        })),
      );
      const notes = newNodes
        .filter((n) => n.annotation)
        .map((n) => ({ nodeId: n.id, content: n.annotation! }));
      if (notes.length > 0) await tx.insert(nodeAnnotations).values(notes);
    }
    if (newEdges.length > 0) {
      await tx.insert(edges).values(
        newEdges.map((e) => ({
          id: e.id,
          projectId: e.projectId,
          sourceNodeId: e.sourceNodeId,
          targetNodeId: e.targetNodeId,
          sourceSide: e.sourceSide,
          targetSide: e.targetSide,
          edgeStyle: e.edgeStyle,
          label: e.label,
        })),
      );
      const notes = newEdges
        .filter((e) => e.annotation)
        .map((e) => ({ edgeId: e.id, content: e.annotation! }));
      if (notes.length > 0) await tx.insert(edgeAnnotations).values(notes);
    }
    await tx
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(eq(projects.id, projectId));
  });

  return NextResponse.json({ ok: true, nodeCount: newNodes.length, edgeCount: newEdges.length });
}
