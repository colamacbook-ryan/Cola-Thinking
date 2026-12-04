import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

/**
 * Test tích hợp luồng Google OAuth — gọi trực tiếp auth.handler với
 * Google đã mock (2 endpoint oauth2.googleapis.com/token và
 * openidconnect... thực tế provider Google của BetterAuth chỉ cần token
 * endpoint + id_token decode, không gọi userinfo).
 *
 * Chạy với Postgres test DB riêng (KHÔNG dùng DB production):
 *   COLA_TEST_DATABASE_URL=postgres://cola:...@127.0.0.1:15432/cola_thinking_test
 * DB này phải được migrate trước (npx drizzle-kit migrate với DATABASE_URL
 * trỏ vào DB test). Không đặt biến này thì file test fail rõ ràng thay
 * vì chạm nhầm DB khác.
 *
 * Các case theo review Gemini 04/12:
 *  1. Google mới toanh → redirect /onboarding/phone; DB có user
 *     emailVerified=true + account google + session.
 *  2. Pre-hijacking → seed Email/pass chưa verified + phone + credential
 *     + session cũ → callback Google cùng email → session cũ bị xóa,
 *     mật khẩu cũ 401, emailVerified=true, phone=null, có account
 *     Google + session mới.
 *  3. Email/pass đã verified → giữ credential + phone, thêm account
 *     Google, redirect /dashboard.
 *  4. Admin chưa verified → chặn, không tạo account Google, redirect
 *     /auth/error (qua errorCallbackURL /login → /login?error=...).
 *  5. Xem tests/auth-errors.test.ts (allowlist + chống spoofing).
 */

// ---- Mock Google -------------------------------------------------------

interface MockGoogleProfile {
  sub: string;
  email: string;
  name: string;
}

const mockProfiles = new Map<string, MockGoogleProfile>();

function b64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** JWT giả — BetterAuth chỉ decode payload id_token, không verify chữ ký. */
function fakeGoogleIdToken(profile: MockGoogleProfile): string {
  const now = Math.floor(Date.now() / 1000);
  return [
    b64url({ alg: "RS256", kid: "mock", typ: "JWT" }),
    b64url({
      iss: "https://accounts.google.com",
      aud: "test-client-id",
      sub: profile.sub,
      email: profile.email,
      email_verified: true,
      name: profile.name,
      picture: "",
      exp: now + 3600,
      iat: now,
    }),
    "c2lnbmF0dXJl",
  ].join(".");
}

// ---- Cookie jar ---------------------------------------------------------

class Jar {
  private cookies = new Map<string, string>();

  store(res: Response) {
    const headers = res.headers as Headers & {
      getSetCookie?: () => string[];
    };
    const setCookies =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : headers.get("set-cookie")
          ? [headers.get("set-cookie") as string]
          : [];
    for (const sc of setCookies) {
      const [pair] = sc.split(";");
      const i = pair.indexOf("=");
      if (i > 0) this.cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }

  header(): string {
    return [...this.cookies.entries()]
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
}

// ---- Test setup ----------------------------------------------------------

const TEST_DATABASE_URL = process.env.COLA_TEST_DATABASE_URL;

let auth: (typeof import("../src/lib/auth"))["auth"];
let db: (typeof import("../src/db"))["db"];
let users: typeof import("../src/db/schema").users;
let accounts: typeof import("../src/db/schema").accounts;
let sessions: typeof import("../src/db/schema").sessions;

const realFetch = globalThis.fetch;

async function call(
  path: string,
  init: RequestInit | undefined,
  jar: Jar,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  const cookie = jar.header();
  if (cookie) headers.set("cookie", cookie);
  const res = await auth.handler(
    new Request(`http://localhost:3000${path}`, { ...init, headers }),
  );
  jar.store(res);
  return res;
}

/** Bắt đầu luồng Google: trả về state để gọi callback. */
async function startGoogleFlow(jar: Jar): Promise<string> {
  const res = await call(
    "/api/auth/sign-in/social",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        provider: "google",
        callbackURL: "/dashboard",
        newUserCallbackURL: "/onboarding/phone",
        errorCallbackURL: "/login",
      }),
    },
    jar,
  );
  // sign-in/social qua API trả 200 JSON { url, redirect: true } (không
  // phải 302) — URL Google nằm trong body, state cookie nằm trong
  // Set-Cookie. Trình duyệt thật thì client SDK tự chuyển hướng theo url.
  expect(res.status).toBe(200);
  const body = (await res.json()) as { url?: string; redirect?: boolean };
  expect(body.redirect).toBe(true);
  const location = body.url ?? "";
  expect(location).toContain("accounts.google.com");
  const state = new URL(location).searchParams.get("state");
  expect(state).toBeTruthy();
  return state as string;
}

async function googleCallback(jar: Jar, code: string, state: string) {
  return call(
    `/api/auth/callback/google?code=${code}&state=${encodeURIComponent(state)}`,
    { method: "GET" },
    jar,
  );
}

async function findUserByEmail(email: string) {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return rows[0];
}

async function userAccounts(userId: string) {
  return db.select().from(accounts).where(eq(accounts.userId, userId));
}

async function userSessions(userId: string) {
  return db.select().from(sessions).where(eq(sessions.userId, userId));
}

async function signUpEmail(
  jar: Jar,
  email: string,
  password: string,
  name: string,
) {
  const res = await call(
    "/api/auth/sign-up/email",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password, name }),
    },
    jar,
  );
  expect(res.ok).toBe(true);
}

beforeAll(async () => {
  if (!TEST_DATABASE_URL) {
    throw new Error(
      "Thiếu COLA_TEST_DATABASE_URL — chạy test tích hợp Google OAuth với Postgres test DB riêng, không dùng DB production.",
    );
  }
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  process.env.BETTER_AUTH_SECRET = "test-secret-du-dai-cho-vitest-oauth-flow";
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  process.env.GOOGLE_CLIENT_ID = "test-client-id";
  process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";

  // Mock Google: chỉ chặn token endpoint, còn lại đi fetch thật.
  vi.stubGlobal(
    "fetch",
    (async (input: unknown, init?: RequestInit) => {
      const raw = input as { url?: unknown } | string | URL;
      const url =
        typeof raw === "string"
          ? raw
          : raw instanceof URL
            ? raw.href
            : typeof raw?.url === "string"
              ? raw.url
              : String(raw);
      if (url.startsWith("https://oauth2.googleapis.com/token")) {
        const body = new URLSearchParams(String(init?.body ?? ""));
        const code = body.get("code") ?? "";
        const profile = mockProfiles.get(code);
        if (!profile) {
          return Response.json(
            { error: "invalid_grant" },
            { status: 400 },
          );
        }
        return Response.json({
          access_token: "mock-access-token",
          id_token: fakeGoogleIdToken(profile),
          token_type: "Bearer",
          expires_in: 3600,
          scope: "openid email profile",
        });
      }
      return realFetch(input as RequestInfo, init);
    }) as typeof fetch,
  );

  const authMod = await import("../src/lib/auth");
  const dbMod = await import("../src/db");
  const schema = await import("../src/db/schema");
  auth = authMod.auth;
  db = dbMod.db;
  users = schema.users;
  accounts = schema.accounts;
  sessions = schema.sessions;
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("luồng Google OAuth (mock Google + Postgres test DB)", () => {
  // Email duy nhất mỗi lần chạy — DB test giữ lại giữa các lần chạy,
  // email cố định sẽ làm sign-up lần sau fail vì trùng email.
  const RUN = Date.now().toString(36);
  const emailFor = (tag: string) => `${tag}-${RUN}@vidu.test`;

  it("Case 1 — Google mới toanh: redirect /onboarding/phone, user verified + account google + session", async () => {
    const email = emailFor("moi-toanh-1");
    mockProfiles.set("mock-code-case1", {
      sub: `google-sub-case1-${RUN}`,
      email,
      name: "Người Mới",
    });
    const jar = new Jar();
    const state = await startGoogleFlow(jar);
    const res = await googleCallback(jar, "mock-code-case1", state);

    expect(res.status).toBe(302);
    // User mới → newUserCallbackURL /onboarding/phone.
    expect(res.headers.get("location")).toContain("/onboarding/phone");

    const user = await findUserByEmail(email);
    expect(user).toBeDefined();
    expect(user?.emailVerified).toBe(true);
    const accs = await userAccounts(user!.id);
    expect(accs.map((a) => a.providerId)).toContain("google");
    expect((await userSessions(user!.id)).length).toBeGreaterThanOrEqual(1);
  }, 30_000);

  it("Case 2 — Pre-hijacking: session cũ + mật khẩu cũ bị hủy, phone bị xóa, emailVerified=true", async () => {
    const email = emailFor("bi-cuop-2");
    const password = "MatKhauCu123";
    const jar = new Jar();
    await signUpEmail(jar, email, password, "Nạn Nhân");
    const seeded = await findUserByEmail(email);
    expect(seeded).toBeDefined();
    expect(seeded?.emailVerified).toBe(false);
    // Chủ thật đã nhập SĐT trước khi bị cướp (seed phone).
    await db
      .update(users)
      .set({ phone: "0909123456" })
      .where(eq(users.id, seeded!.id));
    const oldSessions = await userSessions(seeded!.id);
    expect(oldSessions.length).toBe(1);
    const oldSessionId = oldSessions[0].id;

    // Kẻ tấn công không làm gì thêm — chủ thật đăng nhập bằng Google.
    mockProfiles.set("mock-code-case2", {
      sub: `google-sub-case2-${RUN}`,
      email,
      name: "Chủ Thật",
    });
    const googleJar = new Jar();
    const state = await startGoogleFlow(googleJar);
    const res = await googleCallback(googleJar, "mock-code-case2", state);
    expect(res.status).toBe(302);
    // User đã tồn tại → callbackURL /dashboard; vì phone đã bị xóa nên
    // guard ở dashboard layout sẽ đưa tiếp về /onboarding/phone.
    expect(res.headers.get("location")).toContain("/dashboard");

    // Session cũ bị xóa.
    const remaining = await db
      .select()
      .from(sessions)
      .where(eq(sessions.id, oldSessionId));
    expect(remaining.length).toBe(0);

    // Mật khẩu cũ không đăng nhập được nữa (credential đã bị xóa).
    const loginRes = await call(
      "/api/auth/sign-in/email",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      },
      new Jar(),
    );
    expect(loginRes.ok).toBe(false);
    expect(loginRes.status).toBe(401);

    const user = await findUserByEmail(email);
    expect(user?.emailVerified).toBe(true);
    expect(user?.phone).toBeNull();
    const accs = await userAccounts(user!.id);
    expect(accs.map((a) => a.providerId)).toContain("google");
    expect(accs.map((a) => a.providerId)).not.toContain("credential");
    expect((await userSessions(user!.id)).length).toBeGreaterThanOrEqual(1);
  }, 30_000);

  it("Case 3 — Email/pass đã verified: giữ credential + phone, thêm account Google, redirect /dashboard", async () => {
    const email = emailFor("da-verified-3");
    const password = "MatKhauTot123";
    const jar = new Jar();
    await signUpEmail(jar, email, password, "Người Đã Xác Minh");
    const seeded = await findUserByEmail(email);
    await db
      .update(users)
      .set({ emailVerified: true, phone: "0909123456" })
      .where(eq(users.id, seeded!.id));

    mockProfiles.set("mock-code-case3", {
      sub: `google-sub-case3-${RUN}`,
      email,
      name: "Người Đã Xác Minh",
    });
    const googleJar = new Jar();
    const state = await startGoogleFlow(googleJar);
    const res = await googleCallback(googleJar, "mock-code-case3", state);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/dashboard");

    const user = await findUserByEmail(email);
    expect(user?.emailVerified).toBe(true);
    expect(user?.phone).toBe("0909123456");
    const providers = (await userAccounts(user!.id)).map((a) => a.providerId);
    expect(providers).toContain("credential");
    expect(providers).toContain("google");

    // Mật khẩu cũ vẫn đăng nhập được.
    const loginRes = await call(
      "/api/auth/sign-in/email",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      },
      new Jar(),
    );
    expect(loginRes.ok).toBe(true);
  }, 30_000);

  it("Case 4 — Admin chưa verified: bị chặn, không tạo account Google, redirect lỗi", async () => {
    const email = emailFor("admin-chua-verified-4");
    const jar = new Jar();
    await signUpEmail(jar, email, "MatKhauAdmin123", "Admin Test");
    const seeded = await findUserByEmail(email);
    await db
      .update(users)
      .set({ role: "admin" })
      .where(eq(users.id, seeded!.id));
    expect((await findUserByEmail(email))?.emailVerified).toBe(false);

    mockProfiles.set("mock-code-case4", {
      sub: `google-sub-case4-${RUN}`,
      email,
      name: "Admin Test",
    });
    const googleJar = new Jar();
    const state = await startGoogleFlow(googleJar);
    const res = await googleCallback(googleJar, "mock-code-case4", state);
    expect(res.status).toBe(302);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("error=ACCOUNT_NOT_LINKED");

    const user = await findUserByEmail(email);
    const providers = (await userAccounts(user!.id)).map((a) => a.providerId);
    expect(providers).not.toContain("google");
    // Không tạo session mới cho lần đăng nhập Google bị chặn này.
    expect((await userSessions(user!.id)).length).toBe(1);
  }, 30_000);
});
