import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { replaceGraph } from "@/lib/graph-store";
import { getTemplate } from "@/lib/templates";

const createSchema = z.object({
  name: z.string().trim().min(1, "Tên dự án không được trống").max(120),
  /** Khóa mẫu kiến trúc (src/lib/templates.ts) — bỏ trống = dự án trống. */
  template: z.string().max(40).optional(),
});

/**
 * GET /api/projects — danh sách dự án.
 * Admin thấy mọi dự án; user chỉ thấy dự án của mình.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  const rows =
    user.role === "admin"
      ? await db.select().from(projects).orderBy(desc(projects.updatedAt))
      : await db
          .select()
          .from(projects)
          .where(eq(projects.ownerId, user.id))
          .orderBy(desc(projects.updatedAt));
  return NextResponse.json(rows);
}

/** POST /api/projects — tạo dự án mới. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body không phải JSON." }, { status: 400 });
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }
  const template = parsed.data.template ? getTemplate(parsed.data.template) : undefined;
  if (parsed.data.template && !template) {
    return NextResponse.json({ error: "Không có mẫu này." }, { status: 400 });
  }
  const row = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(projects)
      .values({ ownerId: user.id, name: parsed.data.name })
      .returning();
    if (template) await replaceGraph(tx, created.id, template.build());
    return created;
  });
  return NextResponse.json(row, { status: 201 });
}
