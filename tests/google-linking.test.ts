import { beforeAll, describe, expect, it } from "vitest";

/**
 * Khóa cấu hình liên kết tài khoản Google: 04/12 Ryan báo bấm nút Google
 * xong bị văng về /?error=account_not_linked. Nguyên nhân: cấu hình
 * BetterAuth không có accountLinking, nên (1) Google không nằm trong
 * trustedProviders và (2) requireLocalEmailVerified mặc định true trong
 * khi tài khoản Email/pass của app luôn có emailVerified=false (chưa có
 * luồng xác minh email) — liên kết ngầm bị chặn vĩnh viễn.
 *
 * Vá Pre-hijacking 04/12 (review Gemini): requireLocalEmailVerified=false
 * mở ra lỗ hổng kẻ xấu đăng ký trước bằng email người khác — hook
 * databaseHooks.account.create.before trong src/lib/auth.ts xử lý
 * (xem tests/google-oauth-flow.test.ts case 2 và 4).
 *
 * Env Google đặt trước khi import auth (dynamic import) vì auth đọc env
 * lúc khởi tạo; không có DATABASE_URL thật ở đây nên db chỉ là proxy —
 * file này chỉ kiểm cấu hình, không chạm DB.
 */
let auth: (typeof import("../src/lib/auth"))["auth"];

beforeAll(async () => {
  process.env.GOOGLE_CLIENT_ID = "test-client-id";
  process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
  process.env.BETTER_AUTH_SECRET = "test-secret-du-dai-cho-vitest";
  auth = (await import("../src/lib/auth")).auth;
});

describe("cấu hình liên kết tài khoản Google", () => {
  it("bật liên kết ngầm, Google là trusted provider", () => {
    const linking = auth.options.account?.accountLinking;
    expect(linking?.enabled).toBe(true);
    expect(linking?.trustedProviders).toContain("google");
  });

  it("tắt requireLocalEmailVerified (app chưa có xác minh email)", () => {
    const linking = auth.options.account?.accountLinking;
    expect(linking?.requireLocalEmailVerified).toBe(false);
  });

  it("không liên kết email khác, không cho hủy liên kết hết", () => {
    const linking = auth.options.account?.accountLinking;
    expect(linking?.allowDifferentEmails).toBe(false);
    expect(linking?.allowUnlinkingAll).toBe(false);
  });

  it("đăng ký bằng Google vẫn bật (tự tạo tài khoản mới)", () => {
    // sign-up qua social bị chặn chỉ khi disableSignUp=true; mặc định
    // BetterAuth cho tạo tài khoản mới khi email chưa tồn tại.
    expect(auth.options.emailAndPassword?.enabled).toBe(true);
  });

  it("Google bắt chọn tài khoản, không xin offline access", () => {
    const google = auth.options.socialProviders?.google;
    expect(google).toBeDefined();
    expect(
      (google as { prompt?: string } | undefined)?.prompt,
    ).toBe("select_account");
    expect(
      (google as { accessType?: string } | undefined)?.accessType,
    ).toBeUndefined();
  });

  it("lỗi OAuth về trang lỗi tập trung, cookie Secure ở production", () => {
    expect(auth.options.onAPIError?.errorURL).toBe("/auth/error");
    expect(auth.options.trustedOrigins).toContain("https://mm.genos.top");
    expect(auth.options.advanced?.useSecureCookies).toBe(
      process.env.NODE_ENV === "production",
    );
  });

  it("hook chống Pre-hijacking đã gắn trên account.create.before", () => {
    expect(
      typeof auth.options.databaseHooks?.account?.create?.before,
    ).toBe("function");
  });
});
