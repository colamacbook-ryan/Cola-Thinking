/**
 * Kiểm tra quyền truy cập (OWASP A01 — Broken Access Control).
 * Mọi API đều gọi các hàm này TRƯỚC KHI chạm dữ liệu:
 * - requireUser: phải đăng nhập.
 * - canAccessProject: admin được xem mọi dự án; user chỉ dự án của mình.
 */

export interface SessionUser {
  id: string;
  role: string;
  phone: string | null;
}

export function isAdmin(user: SessionUser | null): boolean {
  return user?.role === "admin";
}

/** true khi user được mở dự án có ownerId này. */
export function canAccessProject(
  user: SessionUser | null,
  ownerId: string,
): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  return user.id === ownerId;
}

/** true khi user được quản trị (trang /quan-tri, API /api/admin/*). */
export function canAdminister(user: SessionUser | null): boolean {
  return isAdmin(user);
}
