/**
 * Cấu hình BetterAuth: đăng nhập Google + Email/mật khẩu.
 *
 * - Mật khẩu do BetterAuth băm bằng scrypt, lưu ở bảng account — KHÔNG
 *   lưu plaintext (OWASP A04).
 * - Google chỉ bật khi đã điền GOOGLE_CLIENT_ID/SECRET (tài khoản Google
 *   công ty). Chưa điền thì app vẫn chạy bằng Email/mật khẩu.
 * - Cột mở rộng của user (phone, phoneVerified, role) đặt input: false
 *   để người dùng không tự nâng quyền qua body đăng ký (OWASP A01):
 *   role chỉ admin sửa trực tiếp trong DB / qua API admin.
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as schema from "@/db/schema";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
  }),
  // Khi build chưa có secret thật thì dùng chuỗi giữ chỗ — CHỈ để build qua,
  // môi trường chạy thật BẮT BUỘC đặt BETTER_AUTH_SECRET (xem .env.example).
  secret:
    process.env.BETTER_AUTH_SECRET ??
    "build-only-placeholder-khong-dung-o-moi-truong-that",
  baseURL:
    process.env.BETTER_AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  ...(googleClientId && googleClientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        },
      }
    : {}),
  user: {
    additionalFields: {
      phone: { type: "string", required: false, input: false },
      phoneVerified: { type: "boolean", required: false, input: false },
      role: { type: "string", required: false, defaultValue: "user", input: false },
    },
  },
});
