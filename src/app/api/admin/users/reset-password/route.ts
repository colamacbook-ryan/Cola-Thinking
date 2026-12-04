/**
 * POST /api/admin/users/reset-password — admin cấp link đặt lại mật khẩu
 * cho 1 user (nhóm P0). Chỉ admin (xem src/lib/access.ts).
 *
 * Cách làm đã chọn (ghi rõ theo brief): GỬI LINK đặt lại qua email cho
 * user (dùng chung cơ chế token băm 1 giờ / 1 lần như /forgot-password),
 * KHÔNG sinh mật khẩu tạm — mật khẩu tạm phải truyền miệng rất dễ lộ
 * và user thường quên đổi. Ngoài ra endpoint TRẢ LINK VỀ cho admin hiện
 * 1 lần trên giao diện (để admin chuyển cho user qua Zalo/kênh khác khi
 * email chưa tới, hoặc khi SMTP chưa cấu hình). Link hết hạn sau 1 giờ,
 * dùng 1 lần; admin phải chuyển link qua kênh riêng tư, không đăng công khai.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { canAdminister } from "@/lib/access";
import { issueResetToken } from "@/lib/password-reset";
import { sendResetPasswordEmail } from "@/lib/mail";

const bodySchema = z.object({
  userId: z.string().min(1),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (!canAdminister(user)) {
    return NextResponse.json({ error: "Không có quyền." }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body không phải JSON." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  const [target] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.id, parsed.data.userId))
    .limit(1);
  if (!target) {
    return NextResponse.json(
      { error: "Không tìm thấy tài khoản." },
      { status: 404 },
    );
  }
  const { resetUrl } = await issueResetToken(target.id);
  const mailResult = await sendResetPasswordEmail(target.email, resetUrl);
  return NextResponse.json({
    ok: true,
    email: target.email,
    // Hiện 1 lần cho admin — admin tự chuyển cho user nếu cần.
    resetUrl,
    emailed: mailResult.ok,
    mailReason: mailResult.ok ? undefined : mailResult.reason,
  });
}
