/**
 * Seed tài khoản admin — CHỈ DÙNG KHI PHÁT TRIỂN (dev local).
 *
 * - Chạy:  ADMIN_DEV_EMAIL=... ADMIN_DEV_PASSWORD=... npm run seed:admin
 * - Mật khẩu do BetterAuth băm (scrypt), không lưu plaintext.
 * - Tài khoản này KHÔNG được dùng ở môi trường thật; khi deploy thật thì
 *   tạo admin bằng cách đăng ký tài khoản rồi sửa role trực tiếp trong DB.
 * - Không in mật khẩu ra log/màn hình.
 */
import { auth } from "../src/lib/auth";
import { db } from "../src/db";
import { users } from "../src/db/schema";
import { eq } from "drizzle-orm";

async function main() {
  const email = process.env.ADMIN_DEV_EMAIL;
  const password = process.env.ADMIN_DEV_PASSWORD;
  if (!email || !password) {
    console.error("Thiếu ADMIN_DEV_EMAIL hoặc ADMIN_DEV_PASSWORD trong môi trường.");
    process.exit(1);
  }
  if (password.length < 12) {
    console.error("Mật khẩu seed phải dài ít nhất 12 ký tự.");
    process.exit(1);
  }
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) {
    console.log(`Tài khoản ${email} đã tồn tại — không tạo lại.`);
    return;
  }
  const result = await auth.api.signUpEmail({
    body: { email, password, name: "Admin (dev)" },
  });
  const userId = (result as { user?: { id?: string } }).user?.id;
  if (!userId) {
    console.error("Đăng ký thất bại — kiểm tra DATABASE_URL và BETTER_AUTH_SECRET.");
    process.exit(1);
  }
  await db
    .update(users)
    .set({ role: "admin", updatedAt: new Date() })
    .where(eq(users.id, userId));
  console.log(`Đã tạo admin dev: ${email} (role=admin). Chỉ dùng khi phát triển.`);
}

main().catch((err) => {
  console.error("Seed thất bại:", err instanceof Error ? err.message : err);
  process.exit(1);
});
