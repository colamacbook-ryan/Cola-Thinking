/**
 * POST /api/auth/reset-password — đặt mật khẩu mới bằng token từ email.
 * Body: { token, newPassword }. Token sai / hết hạn / đã dùng → 400 với
 * thông báo chung "link không hợp lệ hoặc đã hết hạn" (không phân biệt
 * lý do — tránh lộ token có tồn tại không).
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { resetPasswordWithToken } from "@/lib/password-reset";

const bodySchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(1),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu không hợp lệ." },
      { status: 400 },
    );
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu không hợp lệ." },
      { status: 400 },
    );
  }
  const result = await resetPasswordWithToken(
    parsed.data.token,
    parsed.data.newPassword,
  );
  if (!result.ok) {
    if (result.reason === "password-too-short") {
      return NextResponse.json(
        { error: "Mật khẩu phải dài ít nhất 8 ký tự." },
        { status: 400 },
      );
    }
    if (result.reason === "password-too-long") {
      return NextResponse.json(
        { error: "Mật khẩu dài tối đa 128 ký tự." },
        { status: 400 },
      );
    }
    return NextResponse.json(
      {
        error:
          "Link đặt lại không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu link mới.",
      },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true });
}
