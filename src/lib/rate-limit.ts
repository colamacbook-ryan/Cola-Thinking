/**
 * Chống brute-force đăng nhập/đăng ký (nhóm P0, 04/12/2026).
 *
 * - Giới hạn: 5 lần thử sai / 15 phút cho mỗi (hành động + IP + email);
 *   đủ 5 lần thì khóa tạm 15 phút, trả 429 + thông báo tiếng Việt.
 * - Đăng nhập đúng thì xóa đếm (reset). Khóa tạm luôn có hết hạn —
 *   không bao giờ khóa vĩnh viễn user thật.
 * - Lưu đếm trong Postgres (bảng auth_rate_limits) vì app đã có DB sẵn;
 *   KHÔNG dùng Redis vì VPS chưa có Redis. Logic thuần tách khỏi store
 *   (interface RateLimitStore) để test được bằng MemoryRateLimitStore
 *   mà không cần DB.
 * - IP lấy từ X-Forwarded-For (nginx đặt) — đầu tiên trong danh sách,
 *   fallback X-Real-IP. Sau reverse proxy của mình nên tin header này.
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { authRateLimits } from "@/db/schema";

/** Số lần sai tối đa trong 1 cửa sổ trước khi khóa tạm. */
export const AUTH_RATE_LIMIT_MAX_ATTEMPTS = 5;
/** Cửa sổ đếm: 15 phút. */
export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
/** Thời gian khóa tạm sau khi đủ số lần sai: 15 phút. */
export const AUTH_RATE_LIMIT_LOCK_MS = 15 * 60 * 1000;

export const RATE_LIMIT_MESSAGE =
  "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút.";

export interface RateLimitRow {
  attempts: number;
  windowStartedAt: Date;
  lockedUntil: Date | null;
}

export interface RateLimitStore {
  get(key: string): Promise<RateLimitRow | null>;
  upsert(key: string, row: RateLimitRow): Promise<void>;
  delete(key: string): Promise<void>;
}

/** Store trong bộ nhớ — chỉ dùng cho test (không bền vững qua restart). */
export class MemoryRateLimitStore implements RateLimitStore {
  private rows = new Map<string, RateLimitRow>();

  async get(key: string): Promise<RateLimitRow | null> {
    return this.rows.get(key) ?? null;
  }

  async upsert(key: string, row: RateLimitRow): Promise<void> {
    this.rows.set(key, { ...row });
  }

  async delete(key: string): Promise<void> {
    this.rows.delete(key);
  }
}

/** Store Postgres — store chạy thật trên VPS. */
export class PostgresRateLimitStore implements RateLimitStore {
  async get(key: string): Promise<RateLimitRow | null> {
    const [row] = await db
      .select()
      .from(authRateLimits)
      .where(eq(authRateLimits.key, key))
      .limit(1);
    if (!row) return null;
    return {
      attempts: row.attempts,
      windowStartedAt: row.windowStartedAt,
      lockedUntil: row.lockedUntil,
    };
  }

  async upsert(key: string, row: RateLimitRow): Promise<void> {
    await db
      .insert(authRateLimits)
      .values({
        key,
        attempts: row.attempts,
        windowStartedAt: row.windowStartedAt,
        lockedUntil: row.lockedUntil,
      })
      .onConflictDoUpdate({
        target: authRateLimits.key,
        set: {
          attempts: row.attempts,
          windowStartedAt: row.windowStartedAt,
          lockedUntil: row.lockedUntil,
          updatedAt: new Date(),
        },
      });
  }

  async delete(key: string): Promise<void> {
    await db.delete(authRateLimits).where(eq(authRateLimits.key, key));
  }
}

export type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

/**
 * Kiểm tra khóa có bị khóa tạm không. Cửa sổ cũ (quá 15 phút) thì dọn
 * dòng cũ và cho qua — đếm lại từ đầu.
 */
export async function checkRateLimit(
  store: RateLimitStore,
  key: string,
  now: Date = new Date(),
): Promise<RateLimitDecision> {
  const row = await store.get(key);
  if (!row) return { allowed: true };
  if (row.lockedUntil && row.lockedUntil.getTime() > now.getTime()) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(
        (row.lockedUntil.getTime() - now.getTime()) / 1000,
      ),
    };
  }
  if (now.getTime() - row.windowStartedAt.getTime() > AUTH_RATE_LIMIT_WINDOW_MS) {
    await store.delete(key);
    return { allowed: true };
  }
  if (row.attempts >= AUTH_RATE_LIMIT_MAX_ATTEMPTS) {
    // Phòng thủ: đủ số lần mà chưa có khóa (vd dữ liệu cũ) thì khóa luôn.
    const lockedUntil = new Date(now.getTime() + AUTH_RATE_LIMIT_LOCK_MS);
    await store.upsert(key, { ...row, lockedUntil });
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(AUTH_RATE_LIMIT_LOCK_MS / 1000),
    };
  }
  return { allowed: true };
}

/** Ghi 1 lần thử sai: tăng đếm, đủ 5 lần thì đặt khóa tạm 15 phút. */
export async function recordAuthFailure(
  store: RateLimitStore,
  key: string,
  now: Date = new Date(),
): Promise<void> {
  const row = await store.get(key);
  if (
    !row ||
    now.getTime() - row.windowStartedAt.getTime() > AUTH_RATE_LIMIT_WINDOW_MS
  ) {
    await store.upsert(key, {
      attempts: 1,
      windowStartedAt: now,
      lockedUntil: null,
    });
    return;
  }
  const attempts = row.attempts + 1;
  await store.upsert(key, {
    attempts,
    windowStartedAt: row.windowStartedAt,
    lockedUntil:
      attempts >= AUTH_RATE_LIMIT_MAX_ATTEMPTS
        ? new Date(now.getTime() + AUTH_RATE_LIMIT_LOCK_MS)
        : row.lockedUntil,
  });
}

/** Đăng nhập/đăng ký đúng thì xóa đếm của khóa đó. */
export async function recordAuthSuccess(
  store: RateLimitStore,
  key: string,
): Promise<void> {
  await store.delete(key);
}

/** Khóa đếm: "hành động:ip:email" — email chuẩn hóa thường + bỏ khoảng trắng. */
export function buildRateLimitKey(
  action: "sign-in" | "sign-up" | "forgot-password",
  ip: string,
  email?: string | null,
): string {
  const normalizedEmail = (email ?? "").trim().toLowerCase();
  return normalizedEmail
    ? `${action}:${ip}:${normalizedEmail}`
    : `${action}:${ip}`;
}

/** IP client: X-Forwarded-For (nginx đặt) lấy IP đầu, fallback X-Real-IP. */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0].trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}
