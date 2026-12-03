export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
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
import CanvasEditor from "@/components/CanvasEditor";
import type { ColaNode } from "@/components/flow-parts";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/dang-nhap");
  if (!user.phone) redirect("/nhap-sdt");

  const id = (await params).id;
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  const project = rows[0];
  if (!project) notFound();
  if (!canAccessProject(user, project.ownerId)) redirect("/bang-dieu-khien");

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

  const initialNodes: ColaNode[] = nodeRows.map((n) => ({
    id: n.id,
    type: "cola",
    position: { x: n.positionX, y: n.positionY },
    data: {
      label: n.label,
      nodeType: n.type,
      annotation: nodeNoteById.get(n.id) ?? null,
    },
  }));

  const initialEdges = edgeRows.map((e) => ({
    id: e.id,
    source: e.sourceNodeId,
    target: e.targetNodeId,
    sourceHandle: `${e.sourceSide}-source`,
    targetHandle: `${e.targetSide}-target`,
    type: "cola" as const,
    data: {
      edgeStyle: e.edgeStyle as "bezier" | "step" | "straight",
      label: e.label,
      annotation: edgeNoteById.get(e.id) ?? null,
      fanOffset: 0,
    },
  }));

  return (
    <CanvasEditor
      projectId={project.id}
      projectName={project.name}
      initialNodes={initialNodes}
      initialEdges={initialEdges}
    />
  );
}
