import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { canAccessProject } from "@/lib/access";

async function loadProject(id: string) {
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  return rows[0] ?? null;
}

const renameSchema = z.object({
  name: z.string().trim().min(1, "Tên dự án không được trống").max(120),
});

/** GET /api/projects/[id] — chi tiết dự án (kiểm quyền sở hữu). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  const project = await loadProject((await params).id);
  if (!project) {
    return NextResponse.json({ error: "Không tìm thấy dự án." }, { status: 404 });
  }
  if (!canAccessProject(user, project.ownerId)) {
    return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
  }
  return NextResponse.json(project);
}

/** PATCH /api/projects/[id] — đổi tên dự án. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  const project = await loadProject((await params).id);
  if (!project) {
    return NextResponse.json({ error: "Không tìm thấy dự án." }, { status: 404 });
  }
  if (!canAccessProject(user, project.ownerId)) {
    return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body không phải JSON." }, { status: 400 });
  }
  const parsed = renameSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }
  const [row] = await db
    .update(projects)
    .set({ name: parsed.data.name, updatedAt: new Date() })
    .where(eq(projects.id, project.id))
    .returning();
  return NextResponse.json(row);
}

/** DELETE /api/projects/[id] — xóa dự án (node/dây/chú thích xóa theo nhờ CASCADE). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  const project = await loadProject((await params).id);
  if (!project) {
    return NextResponse.json({ error: "Không tìm thấy dự án." }, { status: 404 });
  }
  if (!canAccessProject(user, project.ownerId)) {
    return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
  }
  await db.delete(projects).where(eq(projects.id, project.id));
  return NextResponse.json({ ok: true });
}
