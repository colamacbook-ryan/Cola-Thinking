/**
 * Handler BetterAuth + chống brute-force (nhóm P0, 04/12/2026).
 *
 * Rate limit chỉ áp cho 3 endpoint POST hay bị dò mật khẩu:
 * - /api/auth/sign-in/email, /api/auth/sign-up/email (khóa theo IP + email)
 * - /api/auth/sign-in/social (khóa theo IP — body không có email)
 * 5 lần sai / 15 phút → 429 + thông báo tiếng Việt, khóa tạm 15 phút.
 * Đăng nhập/đăng ký đúng thì reset đếm. Các endpoint khác (GET session,
 * callback Google, sign-out...) đi thẳng, không qua rate limit.
 *
 * Đếm sai = response 4xx trở lên từ BetterAuth (sai mật khẩu → 401,
 * email đã dùng → 422...). Response 2xx thì reset đếm.
 * Rate limit lỗi (vd bảng chưa migrate) thì cho qua (fail-open) và ghi
 * log — không được để rate limit làm sập đăng nhập của user thật.
 */
import { NextResponse, type NextRequest } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import {
  buildRateLimitKeys,
  checkRateLimit,
  getClientIp,
  PostgresRateLimitStore,
  RATE_LIMIT_MESSAGE,
  recordAuthFailure,
  recordAuthSuccess,
} from "@/lib/rate-limit";

const handler = toNextJsHandler(auth);

export const GET = handler.GET;

/** Endpoint POST cần chống brute-force → tên hành động để làm khóa đếm. */
const RATE_LIMITED_POST = new Map<string, "sign-in" | "sign-up">([
  ["/sign-in/email", "sign-in"],
  ["/sign-up/email", "sign-up"],
  ["/sign-in/social", "sign-in"],
]);

async function handlePost(req: NextRequest): Promise<Response> {
  const pathname = new URL(req.url).pathname.replace(/^\/api\/auth/, "");
  const action = RATE_LIMITED_POST.get(pathname);
  if (!action) return handler.POST(req);

  const store = new PostgresRateLimitStore();
  let email: string | undefined;
  try {
    const body: unknown = await req.clone().json();
    if (
      body &&
      typeof body === "object" &&
      typeof (body as { email?: unknown }).email === "string"
    ) {
      email = (body as { email: string }).email;
    }
  } catch {
    // Body không phải JSON (vd form) — đếm theo IP, không chặn request.
  }
  const keyList = buildRateLimitKeys(action, getClientIp(req.headers), email);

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
  } catch (error) {
    console.error("[auth-rate-limit] kiem tra loi, cho qua:", error);
    return handler.POST(req);
  }

  const res = await handler.POST(req);
  try {
    if (res.status >= 400) {
      for (const key of keyList) await recordAuthFailure(store, key);
    } else if (res.status < 300) {
      for (const key of keyList) await recordAuthSuccess(store, key);
    }
  } catch (error) {
    console.error("[auth-rate-limit] ghi dem loi:", error);
  }
  return res;
}

export async function POST(req: NextRequest): Promise<Response> {
  return handlePost(req);
}
