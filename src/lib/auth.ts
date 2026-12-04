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
 *
 * - Chống Pre-hijacking (vá 04/12 theo review Gemini): app chưa có luồng
 *   xác minh email nên tài khoản Email/pass luôn có emailVerified=false.
 *   Kẻ xấu có thể đăng ký trước bằng email của người khác, rồi khi chủ
 *   thật đăng nhập bằng Google, tài khoản Google sẽ bị liên kết ngầm vào
 *   tài khoản kẻ xấu đã tạo. Hook databaseHooks.account.create.before
 *   dưới đây xử lý đúng lúc liên kết Google:
 *   + user đã emailVerified → bỏ qua (liên kết bình thường);
 *   + user là admin mà chưa verified → chặn hẳn (FORBIDDEN), không tạo
 *     account Google, admin phải được xác minh email trước (SQL 1 lần
 *     trên VPS: UPDATE "user" SET email_verified = true WHERE role='admin');
 *   + user thường chưa verified → xóa hết session cũ, xóa account
 *     credential (mật khẩu cũ bị hủy — chỉ còn vào bằng Google), đánh
 *     dấu emailVerified=true, xóa phone để ép chủ thật nhập lại SĐT.
 *   ĐÁNH ĐỔI (ghi rõ cho Ryan): user nào tự tạo tài khoản Email/pass
 *   trước rồi chuyển sang Google thì mật khẩu cũ bị hủy, chỉ còn vào
 *   bằng Google.
 * - Đã xác minh trên source BetterAuth 1.7.29
 *   (node_modules/better-auth/dist/oauth2/link-account.mjs): trong
 *   handleOAuthUserInfo, linkAccount — nơi chạy account.create.before —
 *   chạy TRƯỚC lệnh updateUser({ emailVerified: true }) ở sau, nên hook
 *   vẫn thấy user.emailVerified=false như lúc trước khi liên kết. Test
 *   tích hợp tests/google-oauth-flow.test.ts chứng minh hook chạy đúng.
 */
import { APIError, betterAuth } from "better-auth";
import { and, eq } from "drizzle-orm";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as schema from "@/db/schema";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const isProduction = process.env.NODE_ENV === "production";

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
  // Chỉ chấp nhận request từ domain chính (và localhost khi dev) — chống
  // CSRF qua origin lạ.
  trustedOrigins: ["https://mm.genos.top", "http://localhost:3000"],
  // Lỗi OAuth/API không có errorCallbackURL riêng thì về trang lỗi tập trung.
  onAPIError: { errorURL: "/auth/error" },
  advanced: {
    // Production (sau reverse proxy HTTPS) bắt buộc cookie Secure.
    useSecureCookies: isProduction,
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  account: {
    accountLinking: {
      enabled: true,
      // Google là nhà cung cấp đáng tin: email đã được Google xác minh
      // (claim email_verified), nên tài khoản Google trùng email với tài
      // khoản Email/pass có sẵn thì liên kết ngầm và đăng nhập luôn.
      trustedProviders: ["google"],
      // App chưa có luồng xác minh email nên tài khoản Email/pass luôn
      // có emailVerified=false; giữ mặc định true thì liên kết ngầm bị
      // chặn vĩnh viễn dù Google đã xác minh email. Tắt cờ này theo
      // lệnh Ryan 04/12 — và vá Pre-hijacking bằng hook bên dưới.
      requireLocalEmailVerified: false,
      // Không liên kết tài khoản Google có email khác với tài khoản local.
      allowDifferentEmails: false,
      // Không cho hủy liên kết tới mức tài khoản không còn cách đăng nhập nào.
      allowUnlinkingAll: false,
    },
  },
  databaseHooks: {
    account: {
      create: {
        before: async (account) => {
          // Chỉ xử lý khi liên kết tài khoản Google. Tài khoản mới toanh
          // (đăng ký bằng Google) đã có emailVerified=true từ Google nên
          // bỏ qua ngay.
          if (account.providerId !== "google") return;
          const [user] = await db
            .select()
            .from(schema.users)
            .where(eq(schema.users.id, account.userId))
            .limit(1);
          if (!user || user.emailVerified) return;
          // Admin chưa xác minh email thì chặn hẳn — không tạo account
          // Google, không tạo session. Admin phải được xác minh email
          // trước (SQL 1 lần trên VPS) rồi mới liên kết Google được.
          if (user.role === "admin") {
            throw new APIError("FORBIDDEN", {
              code: "ACCOUNT_NOT_LINKED",
              message:
                "Tài khoản admin chưa xác minh email nên không được liên kết Google.",
            });
          }
          // User thường chưa verified: tài khoản Email/pass này có thể do
          // kẻ khác đăng ký trước bằng email của chủ thật (Pre-hijacking).
          // Hủy toàn bộ dấu vết của tài khoản cũ rồi giao tài khoản cho
          // chủ thật đã xác minh qua Google.
          await db.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));
          await db
            .delete(schema.accounts)
            .where(
              and(
                eq(schema.accounts.userId, user.id),
                eq(schema.accounts.providerId, "credential"),
              ),
            );
          await db
            .update(schema.users)
            .set({ emailVerified: true, phone: null, updatedAt: new Date() })
            .where(eq(schema.users.id, user.id));
        },
      },
    },
  },
  ...(googleClientId && googleClientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            // Luôn hiện màn hình chọn tài khoản Google thay vì tự dùng
            // tài khoản đang đăng nhập sẵn. Giữ scope mặc định, KHÔNG
            // bật accessType offline (không cần refresh token).
            prompt: "select_account",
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
