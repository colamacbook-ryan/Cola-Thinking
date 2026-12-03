import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

const createSchema = z.object({
  name: z.string().trim().min(1, "Tên dự án không được trống").max(120),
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
  const [row] = await db
    .insert(projects)
    .values({ ownerId: user.id, name: parsed.data.name })
    .returning();
  return NextResponse.json(row, { status: 201 });
}
