/**
 * Lấy phiên đăng nhập trong Server Component / Route Handler.
 * Trả về null khi chưa đăng nhập.
 */
import { headers } from "next/headers";
import { auth } from "./auth";
import type { SessionUser } from "./access";

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const u = session.user as unknown as Record<string, unknown>;
  return {
    id: String(u.id),
    role: typeof u.role === "string" ? u.role : "user",
    phone: typeof u.phone === "string" ? u.phone : null,
  };
}
