import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { canAccessProject } from "@/lib/access";
import { buildDiagramExport } from "@/lib/export-json";
import { loadGraph } from "@/lib/graph-store";

/**
 * GET /api/projects/[id]/export — tải file JSON mô tả sơ đồ chính xác 100%
 * (định dạng cola-thinking-diagram v2: node có loại, trạng thái, công nghệ,
 * tag, khung cha; dây có hướng, loại liên kết, nhãn 2 đầu) để AI đọc là
 * hiểu ngay sơ đồ, không cần chụp ảnh.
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
  const graph = await loadGraph(project.id);
  const payload = buildDiagramExport({ id: project.id, name: project.name }, graph);
  return NextResponse.json(payload, {
    headers: {
      "Content-Disposition": `attachment; filename="cola-thinking-${project.id}.json"`,
    },
  });
}
