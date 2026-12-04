/**
 * Lấy phiên đăng nhập trong Server Component / Route Handler.
 * Trả về null khi chưa đăng nhập.
 */
import { headers } from "next/headers";
import { auth } from "./auth";
import type { SessionUser } from "./access";

function toSessionUser(session: { user: unknown } | null): SessionUser | null {
  if (!session?.user) return null;
  const u = session.user as unknown as Record<string, unknown>;
  return {
    id: String(u.id),
    role: typeof u.role === "string" ? u.role : "user",
    phone: typeof u.phone === "string" ? u.phone : null,
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return toSessionUser(session);
}

/**
 * Lấy phiên đăng nhập TRỰC TIẾP TỪ DATABASE, bỏ qua cookie cache.
 * Dùng cho guard ở layout: user đóng tab giữa chừng (chưa nhập SĐT)
 * rồi vào lại vẫn phải bị chặn — không được tin session đã cache trong
 * cookie, vì cookie có thể là session cũ trước khi phone bị xóa.
 */
export async function getSessionUserFresh(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });
  return toSessionUser(session);
}
