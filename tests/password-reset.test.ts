/**
 * Test quên / đặt lại mật khẩu (nhóm P0) — phần logic thuần, không cần DB:
 * token ngẫu nhiên + băm SHA-256, kiểm tra còn dùng được không.
 * Phần chạm DB (issueResetToken / resetPasswordWithToken — claim nguyên tử,
 * đổi mật khẩu, hủy session) được kiểm live trên VPS sau deploy.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildResetUrl,
  createResetTokenPair,
  hashResetToken,
  isResetTokenUsable,
  RESET_TOKEN_TTL_MS,
} from "@/lib/password-reset";

describe("password-reset token", () => {
  it("token ngẫu nhiên, hash là SHA-256 hex của token", () => {
    const { token, tokenHash } = createResetTokenPair();
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(tokenHash).toBe(
      createHash("sha256").update(token, "utf8").digest("hex"),
    );
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    // Token gốc KHÔNG xuất hiện trong hash (không lưu plaintext).
    expect(tokenHash).not.toContain(token.slice(0, 8));
  });

  it("mỗi lần sinh token khác nhau", () => {
    const a = createResetTokenPair();
    const b = createResetTokenPair();
    expect(a.token).not.toBe(b.token);
    expect(a.tokenHash).not.toBe(b.tokenHash);
  });

  it("hashResetToken xác định — cùng token cho cùng hash", () => {
    expect(hashResetToken("abc")).toBe(hashResetToken("abc"));
    expect(hashResetToken("abc")).not.toBe(hashResetToken("abd"));
  });

  it("TTL đúng 1 giờ", () => {
    expect(RESET_TOKEN_TTL_MS).toBe(60 * 60 * 1000);
  });

  it("isResetTokenUsable: còn hạn + chưa dùng thì được", () => {
    const now = new Date("2026-12-04T12:00:00+07:00");
    expect(
      isResetTokenUsable(
        { expiresAt: new Date(now.getTime() + 1000), usedAt: null },
        now,
      ),
    ).toBe(true);
  });

  it("isResetTokenUsable: hết hạn thì từ chối", () => {
    const now = new Date("2026-12-04T12:00:00+07:00");
    expect(
      isResetTokenUsable(
        { expiresAt: new Date(now.getTime() - 1000), usedAt: null },
        now,
      ),
    ).toBe(false);
  });

  it("isResetTokenUsable: đã dùng 1 lần thì lần 2 từ chối", () => {
    const now = new Date("2026-12-04T12:00:00+07:00");
    expect(
      isResetTokenUsable(
        {
          expiresAt: new Date(now.getTime() + 3_600_000),
          usedAt: new Date(now.getTime() - 1000),
        },
        now,
      ),
    ).toBe(false);
  });

  it("buildResetUrl trỏ đúng /reset-password?token=...", () => {
    const url = buildResetUrl("TOKEN123");
    expect(url).toContain("/reset-password?token=TOKEN123");
    expect(url.startsWith("http")).toBe(true);
  });
});
