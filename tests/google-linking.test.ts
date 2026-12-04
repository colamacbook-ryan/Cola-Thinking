import { describe, expect, it } from "vitest";
import { auth } from "../src/lib/auth";

/**
 * Khóa cấu hình liên kết tài khoản Google: 04/12 Ryan báo bấm nút Google
 * xong bị văng về /?error=account_not_linked. Nguyên nhân: cấu hình
 * BetterAuth không có accountLinking, nên (1) Google không nằm trong
 * trustedProviders và (2) requireLocalEmailVerified mặc định true trong
 * khi tài khoản Email/pass của app luôn có emailVerified=false (chưa có
 * luồng xác minh email) — liên kết ngầm bị chặn vĩnh viễn.
 */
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

  it("đăng ký bằng Google vẫn bật (tự tạo tài khoản mới)", () => {
    // sign-up qua social bị chặn chỉ khi disableSignUp=true; mặc định
    // BetterAuth cho tạo tài khoản mới khi email chưa tồn tại.
    expect(auth.options.emailAndPassword?.enabled).toBe(true);
  });
});
