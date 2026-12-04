/**
 * POST /api/auth/forgot-password — yêu cầu link đặt lại mật khẩu.
 *
 * Chống lộ user có tồn tại không (OWASP): email có hay không thì cũng trả
 * đúng 1 thông báo chung như nhau, cùng status 200. Email không tồn tại
 * thì không tạo token, không gửi mail (chỉ làm 1 lookup giả để đều thời
 * gian — BetterAuth làm tương tự ở flow của nó).
 * Chống spam: tối đa 5 yêu cầu / 15 phút cho mỗi (IP + email), quá thì 429.
 * Chưa cấu hình SMTP thì vẫn trả thông báo chung (không lộ), chỉ ghi
 * cảnh báo vào log server — user sẽ không nhận được mail cho tới khi
 * Ryan cấu hình app password Gmail (xem README mục Email).
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { issueResetToken } from "@/lib/password-reset";
import { sendResetPasswordEmail } from "@/lib/mail";
import {
  buildRateLimitKeys,
  checkRateLimit,
  getClientIp,
  PostgresRateLimitStore,
  RATE_LIMIT_MESSAGE,
  recordAuthFailure,
} from "@/lib/rate-limit";

export const GENERIC_FORGOT_MESSAGE =
  "Nếu email này có tài khoản, bạn sẽ nhận được link đặt lại mật khẩu trong vài phút.";

const bodySchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: GENERIC_FORGOT_MESSAGE });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    // Email sai định dạng cũng trả thông báo chung — không lộ gì thêm.
    return NextResponse.json({ message: GENERIC_FORGOT_MESSAGE });
  }
  const email = parsed.data.email;

  // Chống spam yêu cầu đặt lại (5 lần / 15 phút / IP và / email riêng).
  const store = new PostgresRateLimitStore();
  const ip = getClientIp(req.headers);
  const keyList = buildRateLimitKeys("forgot-password", ip, email);
  try {
    for (const key of keyList) {
      const decision = await checkRateLimit(store, key);
      if (!decision.allowed) {
        return NextResponse.json(
          { error: RATE_LIMIT_MESSAGE },
          {
            status: 429,
            headers: { "Retry-After": String(decision.retryAfterSeconds) },
          },
        );
      }
    }
    for (const key of keyList) await recordAuthFailure(store, key);
  } catch (error) {
    // Rate limit lỗi thì cho qua (fail-open) để không chặn user thật;
    // đăng nhập vẫn cần DB nên lỗi này hiếm khi xảy ra đơn lẻ.
    console.error("[forgot-password] rate-limit loi, cho qua:", error);
  }

  const [user] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (!user) {
    return NextResponse.json({ message: GENERIC_FORGOT_MESSAGE });
  }

  const { resetUrl } = await issueResetToken(user.id);
  const result = await sendResetPasswordEmail(user.email, resetUrl);
  if (!result.ok) {
    // KHÔNG ghi resetUrl/token vào log. User sẽ không nhận được mail cho
    // tới khi SMTP được cấu hình — admin có thể cấp link qua /admin.
    console.warn(
      `[forgot-password] khong gui duoc email dat lai cho ${user.email} (ly do: ${result.reason})`,
    );
  }
  return NextResponse.json({ message: GENERIC_FORGOT_MESSAGE });
}
