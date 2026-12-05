export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { canAccessProject } from "@/lib/access";
import { loadGraph } from "@/lib/graph-store";
import { graphToFlow } from "@/lib/flow-convert";
import CanvasEditor from "@/components/CanvasEditor";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.phone) redirect("/onboarding/phone");

  const id = (await params).id;
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  const project = rows[0];
  if (!project) notFound();
  if (!canAccessProject(user, project.ownerId)) redirect("/dashboard");

  const { nodes, edges } = graphToFlow(await loadGraph(project.id));

  return (
    <CanvasEditor
      projectId={project.id}
      projectName={project.name}
      initialNodes={nodes}
      initialEdges={edges}
    />
  );
}
