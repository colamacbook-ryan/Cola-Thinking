import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { isValidVietnamesePhone, normalizePhone } from "@/lib/phone";

/**
 * POST /api/me/phone — lưu SĐT lần đầu sau khi đăng nhập.
 *
 * Chỉ nhập rồi cho qua tạm, KHÔNG kiểm chứng SMS lúc này; phone_verified
 * luôn được đặt false — chỗ cắm OTP sau này (xem README).
 */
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
  const raw = (body as Record<string, unknown>)?.phone;
  if (typeof raw !== "string" || !isValidVietnamesePhone(raw)) {
    return NextResponse.json(
      { error: "Số điện thoại không hợp lệ." },
      { status: 400 },
    );
  }
  const phone = normalizePhone(raw)!;
  await db
    .update(users)
    .set({ phone, phoneVerified: false, updatedAt: new Date() })
    .where(eq(users.id, user.id));
  return NextResponse.json({ phone, phoneVerified: false });
}
