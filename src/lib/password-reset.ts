/**
 * Quên / đặt lại mật khẩu (nhóm P0, 04/12/2026).
 *
 * Thiết kế — KHÔNG dùng flow forget-password có sẵn của BetterAuth vì
 * BetterAuth lưu token dạng plaintext trong cột identifier của bảng
 * verification. Luồng này tự quản lý bảng password_reset_tokens:
 * - Token gốc: 32 byte ngẫu nhiên (crypto.randomBytes), chỉ xuất hiện 1 lần
 *   trong email/link gửi cho user — không lưu, không ghi log.
 * - DB chỉ lưu SHA-256(token): lộ DB cũng không dùng được token.
 * - Hết hạn sau 1 giờ; dùng đúng 1 lần (usedAt). Claim token bằng 1 câu
 *   UPDATE ... WHERE used_at IS NULL AND expires_at > now RETURNING —
 *   2 request cùng token cùng lúc thì chỉ 1 request thắng (chống đua).
 * - Đặt lại xong thì hủy mọi session của user (đăng xuất hết các máy) và
 *   hủy các token khác chưa dùng của user đó.
 * - Mật khẩu mới băm bằng hashPassword của "better-auth/crypto" — đúng
 *   định dạng scrypt BetterAuth dùng khi đăng nhập, nên đăng nhập bằng
 *   mật khẩu mới hoạt động ngay. Tài khoản chỉ có Google (chưa có
 *   credential account) thì tạo mới credential account — đặt mật khẩu
 *   xong user đăng nhập được cả 2 cách.
 */
import { randomBytes, createHash, randomUUID } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/db";
import { accounts, passwordResetTokens, sessions } from "@/db/schema";

/** Token hết hạn sau 1 giờ. */
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

/** Mật khẩu mới phải dài 8–128 ký tự (khớp minPasswordLength của BetterAuth). */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

/** Sinh token gốc + SHA-256 của nó (chỉ SHA-256 mới được lưu vào DB). */
export function createResetTokenPair(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashResetToken(token) };
}

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Token còn dùng được khi chưa dùng lần nào và chưa hết hạn. */
export function isResetTokenUsable(
  row: { expiresAt: Date; usedAt: Date | null },
  now: Date = new Date(),
): boolean {
  return row.usedAt === null && row.expiresAt.getTime() > now.getTime();
}

function getAppBaseUrl(): string {
  return (
    process.env.BETTER_AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

export function buildResetUrl(token: string): string {
  return `${getAppBaseUrl()}/reset-password?token=${encodeURIComponent(token)}`;
}

/**
 * Phát hành token đặt lại cho user: hủy token cũ chưa dùng của user rồi
 * tạo token mới. Trả về token gốc + URL đầy đủ (người gọi gửi qua email
 * hoặc hiện 1 lần cho admin — KHÔNG lưu token gốc ở đâu khác).
 */
export async function issueResetToken(userId: string): Promise<{
  token: string;
  resetUrl: string;
}> {
  const { token, tokenHash } = createResetTokenPair();
  const now = new Date();
  await db
    .delete(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.userId, userId),
        isNull(passwordResetTokens.usedAt),
      ),
    );
  await db.insert(passwordResetTokens).values({
    tokenHash,
    userId,
    expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
  });
  return { token, resetUrl: buildResetUrl(token) };
}

export type ResetPasswordResult =
  | { ok: true }
  | { ok: false; reason: "invalid-token" | "password-too-short" | "password-too-long" };

/**
 * Đặt lại mật khẩu bằng token. Token sai / hết hạn / đã dùng → invalid-token.
 * Claim token trước (đánh usedAt), rồi mới đổi mật khẩu — token dùng 2 lần
 * thì lần 2 luôn rơi vào invalid-token.
 */
export async function resetPasswordWithToken(
  token: string,
  newPassword: string,
): Promise<ResetPasswordResult> {
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, reason: "password-too-short" };
  }
  if (newPassword.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, reason: "password-too-long" };
  }
  const now = new Date();
  // Claim nguyên tử: chỉ 1 request thắng khi 2 request cùng token đua nhau.
  const claimed = await db
    .update(passwordResetTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResetTokens.tokenHash, hashResetToken(token)),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, now),
      ),
    )
    .returning({ userId: passwordResetTokens.userId });
  if (claimed.length === 0) {
    return { ok: false, reason: "invalid-token" };
  }
  const userId = claimed[0].userId;

  const passwordHash = await hashPassword(newPassword);
  const [credential] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(
      and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")),
    )
    .limit(1);
  if (credential) {
    await db
      .update(accounts)
      .set({ password: passwordHash, updatedAt: now })
      .where(eq(accounts.id, credential.id));
  } else {
    await db.insert(accounts).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
    });
  }
  // Hủy mọi session (đăng xuất hết các máy) + hủy token khác chưa dùng.
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db
    .delete(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.userId, userId),
        isNull(passwordResetTokens.usedAt),
      ),
    );
  return { ok: true };
}
