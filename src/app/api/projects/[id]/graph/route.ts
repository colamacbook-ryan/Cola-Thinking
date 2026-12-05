import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { canAccessProject } from "@/lib/access";
import { graphInputSchema, normalizeGraph } from "@/lib/graph";
import { loadGraph, replaceGraph } from "@/lib/graph-store";

async function requireAccess(id: string) {
  const user = await getSessionUser();
  if (!user) return { status: 401 as const, error: "Chưa đăng nhập." };
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  const project = rows[0];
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
  return NextResponse.json(await loadGraph(check.project.id));
}

/**
 * PUT /api/projects/[id]/graph — ghi đè toàn bộ sơ đồ (tự lưu của canvas).
 * Chạy trong 1 transaction. Id không phải UUID được đổi thành UUID mới và
 * dây + khung cha được remap theo. Nhận cả payload v1 (thiếu trường v2).
 */
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const check = await requireAccess((await params).id);
  if (check.status !== 200) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body không phải JSON." }, { status: 400 });
  }
  const parsed = graphInputSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      { error: issue ? `${issue.path.join(".")}: ${issue.message}` : "Dữ liệu không hợp lệ." },
      { status: 400 },
    );
  }
  const graph = normalizeGraph(parsed.data);
  const saved = await db.transaction((tx) => replaceGraph(tx, check.project.id, graph));
  return NextResponse.json({
    ok: true,
    nodeCount: saved.nodes.length,
    edgeCount: saved.edges.length,
  });
}
