export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { edges, nodes, projects } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import ProjectList, { type ProjectPreview } from "./ProjectList";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.phone) redirect("/onboarding/phone");

  const rows =
    user.role === "admin"
      ? await db.select().from(projects).orderBy(desc(projects.updatedAt))
      : await db
          .select()
          .from(projects)
          .where(eq(projects.ownerId, user.id))
          .orderBy(desc(projects.updatedAt));

  /* Dữ liệu thumbnail: node/dây thật của từng dự án (chỉ để vẽ preview). */
  const previews = new Map<string, ProjectPreview>();
  const ids = rows.map((p) => p.id);
  if (ids.length > 0) {
    const [nodeRows, edgeRows] = await Promise.all([
      db
        .select({
          projectId: nodes.projectId,
          id: nodes.id,
          type: nodes.type,
          positionX: nodes.positionX,
          positionY: nodes.positionY,
        })
        .from(nodes)
        .where(inArray(nodes.projectId, ids)),
      db
        .select({
          projectId: edges.projectId,
          sourceNodeId: edges.sourceNodeId,
          targetNodeId: edges.targetNodeId,
        })
        .from(edges)
        .where(inArray(edges.projectId, ids)),
    ]);
    for (const p of rows) {
      previews.set(p.id, {
        nodes: nodeRows
          .filter((n) => n.projectId === p.id)
          .map((n) => ({
            id: n.id,
            type: n.type,
            x: n.positionX,
            y: n.positionY,
          })),
        edges: edgeRows
          .filter((e) => e.projectId === p.id)
          .map((e) => ({ source: e.sourceNodeId, target: e.targetNodeId })),
      });
    }
  }

  return (
    <div className="px-4 py-6 sm:px-8 sm:py-8">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Dự án của bạn</h1>
        <p className="mt-1 text-sm text-ink-2">
          {user.role === "admin"
            ? "Bạn là admin — thấy mọi dự án."
            : "Mỗi dự án lưu một sơ đồ riêng."}
        </p>
      </header>
      <div className="mt-6">
        <ProjectList
          isAdmin={user.role === "admin"}
          initialProjects={rows.map((p) => ({
            id: p.id,
            name: p.name,
            ownerId: p.ownerId,
            updatedAt: p.updatedAt.toISOString(),
            preview: previews.get(p.id) ?? { nodes: [], edges: [] },
          }))}
        />
      </div>
    </div>
  );
}
