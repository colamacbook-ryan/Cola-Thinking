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
  account: {
    accountLinking: {
      enabled: true,
      // Google là nhà cung cấp đáng tin: email đã được Google xác minh
      // (claim email_verified), nên tài khoản Google trùng email với tài
      // khoản Email/pass có sẵn thì liên kết ngầm và đăng nhập luôn,
      // thay vì trả về ?error=account_not_linked.
      trustedProviders: ["google"],
      // App chưa có luồng xác minh email nên tài khoản Email/pass luôn
      // có emailVerified=false; giữ mặc định true thì liên kết ngầm bị
      // chặn vĩnh viễn dù Google đã xác minh email. Tắt cờ này theo
      // lệnh Ryan 04/12.
      // RỦI RO (ghi rõ để Ryan biết): kẻ xấu có thể đăng ký trước bằng
      // email của người khác, rồi nạn nhân đăng nhập Google sẽ rơi vào
      // tài khoản kẻ xấu tạo. Khi nào có xác minh email thì bật lại
      // true.
      requireLocalEmailVerified: false,
    },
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
