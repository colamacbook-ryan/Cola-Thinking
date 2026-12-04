/**
 * Test chống brute-force (nhóm P0) — logic thuần với MemoryRateLimitStore,
 * không cần DB. Store Postgres dùng cùng interface nên hành vi đếm/khóa
 * ở đây cũng là hành vi trên VPS.
 */
import { describe, expect, it } from "vitest";
import {
  AUTH_RATE_LIMIT_LOCK_MS,
  AUTH_RATE_LIMIT_MAX_ATTEMPTS,
  AUTH_RATE_LIMIT_WINDOW_MS,
  buildRateLimitKey,
  buildRateLimitKeys,
  checkRateLimit,
  getClientIp,
  MemoryRateLimitStore,
  RATE_LIMIT_MESSAGE,
  recordAuthFailure,
  recordAuthSuccess,
} from "@/lib/rate-limit";

const T0 = new Date("2026-12-04T12:00:00+07:00");
const at = (ms: number) => new Date(T0.getTime() + ms);

describe("rate-limit", () => {
  it("cho qua dưới 5 lần sai, khóa tạm đúng lần thứ 5", async () => {
    const store = new MemoryRateLimitStore();
    const key = "sign-in:1.2.3.4:a@b.com";
    for (let i = 1; i < AUTH_RATE_LIMIT_MAX_ATTEMPTS; i++) {
      await recordAuthFailure(store, key, at(i * 1000));
      expect(await checkRateLimit(store, key, at(i * 1000))).toEqual({
        allowed: true,
      });
    }
    await recordAuthFailure(store, key, at(5000));
    const decision = await checkRateLimit(store, key, at(5000));
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.retryAfterSeconds).toBeGreaterThan(0);
      expect(decision.retryAfterSeconds).toBeLessThanOrEqual(
        AUTH_RATE_LIMIT_LOCK_MS / 1000,
      );
    }
    expect(RATE_LIMIT_MESSAGE).toContain("15 phút");
  });

  it("đăng nhập đúng thì reset đếm", async () => {
    const store = new MemoryRateLimitStore();
    const key = "sign-in:1.2.3.4:a@b.com";
    for (let i = 0; i < 4; i++) {
      await recordAuthFailure(store, key, at(i * 1000));
    }
    await recordAuthSuccess(store, key);
    // Sau reset, lại được sai 4 lần nữa mà chưa bị khóa.
    for (let i = 0; i < 4; i++) {
      await recordAuthFailure(store, key, at(10_000 + i * 1000));
      expect(await checkRateLimit(store, key, at(10_000 + i * 1000))).toEqual({
        allowed: true,
      });
    }
  });

  it("hết 15 phút thì khóa hết hạn, đếm lại từ đầu", async () => {
    const store = new MemoryRateLimitStore();
    const key = "sign-in:1.2.3.4:a@b.com";
    for (let i = 0; i < 5; i++) {
      await recordAuthFailure(store, key, at(i * 1000));
    }
    expect((await checkRateLimit(store, key, at(5000))).allowed).toBe(false);
    const afterLock = at(AUTH_RATE_LIMIT_LOCK_MS + 60_000);
    expect(await checkRateLimit(store, key, afterLock)).toEqual({
      allowed: true,
    });
    // Đếm lại từ đầu: 1 lần sai sau khi hết khóa chưa khóa lại.
    await recordAuthFailure(store, key, afterLock);
    expect(await checkRateLimit(store, key, afterLock)).toEqual({
      allowed: true,
    });
  });

  it("cửa sổ đếm cũ quá 15 phút thì đếm lại từ đầu (không cộng dồn)", async () => {
    const store = new MemoryRateLimitStore();
    const key = "sign-up:5.6.7.8:c@d.com";
    for (let i = 0; i < 4; i++) {
      await recordAuthFailure(store, key, at(i * 1000));
    }
    const later = at(AUTH_RATE_LIMIT_WINDOW_MS + 1000);
    await recordAuthFailure(store, key, later);
    expect(await checkRateLimit(store, key, later)).toEqual({
      allowed: true,
    });
  });

  it("khóa theo từng (IP + email) riêng — user khác không bị vạ lây", async () => {
    const store = new MemoryRateLimitStore();
    const victim = "sign-in:1.2.3.4:chinha@b.com";
    const other = "sign-in:1.2.3.4:khac@b.com";
    for (let i = 0; i < 5; i++) {
      await recordAuthFailure(store, victim, at(i * 1000));
    }
    expect((await checkRateLimit(store, victim, at(5000))).allowed).toBe(false);
    expect(await checkRateLimit(store, other, at(5000))).toEqual({
      allowed: true,
    });
  });

  it("buildRateLimitKey chuẩn hóa email (thường + bỏ khoảng trắng)", () => {
    expect(buildRateLimitKey("sign-in", "1.2.3.4", "  A@B.COM ")).toBe(
      "sign-in:1.2.3.4:a@b.com",
    );
    expect(buildRateLimitKey("sign-in", "1.2.3.4")).toBe("sign-in:1.2.3.4");
  });

  it("xoay IP vẫn bị khóa theo email (khóa email riêng, không gộp IP)", async () => {
    const store = new MemoryRateLimitStore();
    // Kẻ xấu xoay 5 IP khác nhau cho cùng 1 email — khóa email vẫn bắt được.
    const emailKeys = ["1.1.1.1", "2.2.2.2", "3.3.3.3", "4.4.4.4", "5.5.5.5"].map(
      (ip) => buildRateLimitKeys("sign-in", ip, "nan-nhan@vidu.test")[1],
    );
    expect(new Set(emailKeys).size).toBe(1);
    const emailKey = emailKeys[0];
    for (let i = 0; i < 5; i++) {
      await recordAuthFailure(store, emailKey, at(i * 1000));
    }
    expect((await checkRateLimit(store, emailKey, at(5000))).allowed).toBe(false);
  });

  it("buildRateLimitKeys trả khóa IP + khóa email riêng", () => {
    expect(buildRateLimitKeys("sign-in", "1.2.3.4", "  A@B.COM ")).toEqual([
      "sign-in:ip:1.2.3.4",
      "sign-in:email:a@b.com",
    ]);
    expect(buildRateLimitKeys("sign-in", "1.2.3.4")).toEqual([
      "sign-in:ip:1.2.3.4",
    ]);
  });

  it("getClientIp ưu tiên X-Real-IP (nginx ghi đè, không giả mạo được), fallback X-Forwarded-For", () => {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.9, 10.0.0.1",
      "x-real-ip": "198.51.100.2",
    });
    expect(getClientIp(headers)).toBe("198.51.100.2");
    expect(
      getClientIp(
        new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }),
      ),
    ).toBe("203.0.113.9");
    expect(getClientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe(
      "198.51.100.2",
    );
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});
