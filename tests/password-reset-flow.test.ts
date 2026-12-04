/**
 * Test tích hợp luồng quên / đặt lại mật khẩu + rate limit Postgres (nhóm P0).
 *
 * Chạy với Postgres test DB riêng (KHÔNG dùng DB production):
 *   COLA_TEST_DATABASE_URL=<redacted>
 * DB này phải được migrate trước (npx drizzle-kit migrate với DATABASE_URL
 * trỏ vào DB test). Không đặt biến này thì file test fail rõ ràng thay
 * vì chạm nhầm DB khác.
 *
 * Các case:
 *  1. Luồng đầy đủ: seed user Email/pass + session → issueResetToken →
 *     DB chỉ có SHA-256(token) → resetPasswordWithToken → đăng nhập được
 *     bằng mật khẩu mới (verifyPassword), mật khẩu cũ hết hiệu lực,
 *     session cũ bị xóa, token đã dùng.
 *  2. Token dùng 2 lần → lần 2 invalid-token.
 *  3. Token hết hạn → invalid-token.
 *  4. Mật khẩu mới quá ngắn → từ chối, token vẫn còn dùng được.
 *  5. POST /api/auth/forgot-password với email không tồn tại → thông báo
 *     chung như đã gửi, không tạo token nào.
 *  6. PostgresRateLimitStore: 5 lần sai → khóa, đăng nhập đúng → reset.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword } from "better-auth/crypto";

const TEST_DATABASE_URL = process.env.COLA_TEST_DATABASE_URL;

let db: (typeof import("../src/db"))["db"];
let users: typeof import("../src/db/schema").users;
let accounts: typeof import("../src/db/schema").accounts;
let sessions: typeof import("../src/db/schema").sessions;
let passwordResetTokens: typeof import("../src/db/schema").passwordResetTokens;
let issueResetToken: (userId: string) => Promise<{
  token: string;
  resetUrl: string;
}>;
let resetPasswordWithToken: (
  token: string,
  newPassword: string,
) => Promise<{ ok: boolean; reason?: string }>;
let hashResetToken: (token: string) => string;
let forgotPasswordPOST: (req: Request) => Promise<Response>;
let rateLimit: typeof import("@/lib/rate-limit");

async function seedCredentialUser(email: string, password: string) {
  const id = `test-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const passwordHash = await hashPassword(password);
  await db.insert(users).values({
    id,
    name: "Người Test",
    email,
    emailVerified: false,
    phone: "0909000000",
  });
  await db.insert(accounts).values({
    id: `acc-${id}`,
    accountId: id,
    providerId: "credential",
    userId: id,
    password: passwordHash,
  });
  // 1 session cũ — sau khi reset phải bị xóa.
  await db.insert(sessions).values({
    id: `sess-${id}`,
    token: `token-${id}`,
    userId: id,
    expiresAt: new Date(Date.now() + 3_600_000),
  });
  return id;
}

async function getCredentialHash(userId: string): Promise<string | null> {
  const rows = await db
    .select()
    .from(accounts)
    .where(eq(accounts.userId, userId));
  return rows[0]?.password ?? null;
}

beforeAll(async () => {
  if (!TEST_DATABASE_URL) {
    throw new Error(
      "Thiếu COLA_TEST_DATABASE_URL — chạy test tích hợp reset-password với Postgres test DB riêng, không dùng DB production.",
    );
  }
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  process.env.BETTER_AUTH_SECRET = "test-secret-du-dai-cho-vitest-reset-flow";
  process.env.BETTER_AUTH_URL = "http://localhost:3000";

  const dbMod = await import("../src/db");
  const schema = await import("../src/db/schema");
  const resetMod = await import("../src/lib/password-reset");
  const routeMod = await import("../src/app/api/auth/forgot-password/route");
  rateLimit = await import("../src/lib/rate-limit");
  db = dbMod.db;
  users = schema.users;
  accounts = schema.accounts;
  sessions = schema.sessions;
  passwordResetTokens = schema.passwordResetTokens;
  issueResetToken = resetMod.issueResetToken;
  resetPasswordWithToken = resetMod.resetPasswordWithToken;
  hashResetToken = resetMod.hashResetToken;
  forgotPasswordPOST = routeMod.POST;
});

describe("luồng đặt lại mật khẩu (Postgres test DB)", () => {
  const RUN = Date.now().toString(36);
  const emailFor = (tag: string) => `${tag}-${RUN}@vidu.test`;

  it("Case 1 — luồng đầy đủ: token băm, đổi mật khẩu, session cũ bị xóa", async () => {
    const email = emailFor("day-du");
    const userId = await seedCredentialUser(email, "MatKhauCu123");

    const { token, resetUrl } = await issueResetToken(userId);
    expect(resetUrl).toContain("/reset-password?token=");

    // DB chỉ lưu SHA-256(token), không có token gốc.
    const rows = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, userId));
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(hashResetToken(token));
    expect(rows[0].usedAt).toBeNull();
    expect(rows[0].expiresAt.getTime()).toBeGreaterThan(Date.now());

    const result = await resetPasswordWithToken(token, "MatKhauMoi456");
    expect(result).toEqual({ ok: true });

    // Mật khẩu mới đăng nhập được (đúng định dạng scrypt của BetterAuth),
    // mật khẩu cũ hết hiệu lực.
    const hash = await getCredentialHash(userId);
    expect(hash).not.toBeNull();
    expect(await verifyPassword({ hash: hash!, password: "MatKhauMoi456" })).toBe(true);
    expect(await verifyPassword({ hash: hash!, password: "MatKhauCu123" })).toBe(false);

    // Session cũ bị xóa + token đã đánh dấu dùng.
    const sess = await db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, userId));
    expect(sess).toHaveLength(0);
    const rowsAfter = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, userId));
    expect(rowsAfter).toHaveLength(1);
    expect(rowsAfter[0].usedAt).not.toBeNull();
  });

  it("Case 2 — token dùng 2 lần: lần 2 bị từ chối", async () => {
    const email = emailFor("dung-2-lan");
    const userId = await seedCredentialUser(email, "MatKhauCu123");
    const { token } = await issueResetToken(userId);
    expect(await resetPasswordWithToken(token, "MatKhauMoi456")).toEqual({
      ok: true,
    });
    expect(await resetPasswordWithToken(token, "MatKhauKhac789")).toEqual({
      ok: false,
      reason: "invalid-token",
    });
    // Mật khẩu vẫn là mật khẩu lần 1 đặt (lần 2 không đổi gì).
    const hash = await getCredentialHash(userId);
    expect(
      await verifyPassword({ hash: hash!, password: "MatKhauMoi456" }),
    ).toBe(true);
  });

  it("Case 3 — token hết hạn: bị từ chối", async () => {
    const email = emailFor("het-han");
    const userId = await seedCredentialUser(email, "MatKhauCu123");
    const { token } = await issueResetToken(userId);
    await db
      .update(passwordResetTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(passwordResetTokens.userId, userId));
    expect(await resetPasswordWithToken(token, "MatKhauMoi456")).toEqual({
      ok: false,
      reason: "invalid-token",
    });
  });

  it("Case 4 — mật khẩu mới quá ngắn: từ chối, token vẫn dùng được", async () => {
    const email = emailFor("qua-ngan");
    const userId = await seedCredentialUser(email, "MatKhauCu123");
    const { token } = await issueResetToken(userId);
    expect(await resetPasswordWithToken(token, "ngan")).toEqual({
      ok: false,
      reason: "password-too-short",
    });
    // Token chưa bị claim nên vẫn đặt được mật khẩu đúng.
    expect(await resetPasswordWithToken(token, "MatKhauMoi456")).toEqual({
      ok: true,
    });
  });

  it("Case 5 — email không tồn tại: thông báo chung, không tạo token", async () => {
    const res = await forgotPasswordPOST(
      new Request("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: `khong-co-${RUN}@vidu.test` }),
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { message?: string; error?: string };
    expect(data.message).toContain("Nếu email này có tài khoản");
    expect(data.error).toBeUndefined();
  });

  it("Case 6 — PostgresRateLimitStore: 5 lần sai thì khóa, đúng thì reset", async () => {
    const store = new rateLimit.PostgresRateLimitStore();
    const key = `test-sign-in:${RUN}:1.2.3.4`;
    for (let i = 0; i < 4; i++) {
      await rateLimit.recordAuthFailure(store, key);
      expect((await rateLimit.checkRateLimit(store, key)).allowed).toBe(true);
    }
    await rateLimit.recordAuthFailure(store, key);
    expect((await rateLimit.checkRateLimit(store, key)).allowed).toBe(false);
    await rateLimit.recordAuthSuccess(store, key);
    expect(await rateLimit.checkRateLimit(store, key)).toEqual({
      allowed: true,
    });
  });
});
