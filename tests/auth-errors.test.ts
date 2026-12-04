import { describe, expect, it } from "vitest";
import {
  DEFAULT_AUTH_ERROR_MESSAGE,
  getAuthErrorMessage,
} from "../src/lib/auth-errors";

/**
 * Case 5 (review Gemini 04/12): trang lỗi OAuth /auth/error chỉ hiện
 * thông báo trong allowlist — mã lỗi trong URL do kẻ tấn công điều
 * khiển được, tuyệt đối không render trực tiếp chuỗi ?error= ra trang.
 */
describe("getAuthErrorMessage — allowlist chống spoofing", () => {
  it("mã state_mismatch hiện đúng tiếng Việt trong allowlist", () => {
    expect(getAuthErrorMessage("state_mismatch")).toContain("hết hạn");
  });

  it("mã account_not_linked (chữ thường, từ OAuth callback) có thông báo", () => {
    expect(getAuthErrorMessage("account_not_linked")).toContain("chưa liên kết");
  });

  it("mã ACCOUNT_NOT_LINKED (chữ hoa, từ APIError trong hook) dùng chung thông báo", () => {
    expect(getAuthErrorMessage("ACCOUNT_NOT_LINKED")).toBe(
      getAuthErrorMessage("account_not_linked"),
    );
  });

  it("mã lạ rơi về thông báo mặc định, KHÔNG in chuỗi URL", () => {
    const spoof = "Chuyen_tien_vao_STK_123";
    const message = getAuthErrorMessage(spoof);
    expect(message).toBe(DEFAULT_AUTH_ERROR_MESSAGE);
    expect(message).not.toContain(spoof);
    expect(message).not.toContain("STK");
  });

  it("mã rỗng / thiếu cũng về thông báo mặc định", () => {
    expect(getAuthErrorMessage(null)).toBe(DEFAULT_AUTH_ERROR_MESSAGE);
    expect(getAuthErrorMessage(undefined)).toBe(DEFAULT_AUTH_ERROR_MESSAGE);
    expect(getAuthErrorMessage("")).toBe(DEFAULT_AUTH_ERROR_MESSAGE);
  });

  it("unable_to_create_user có thông báo riêng trong allowlist", () => {
    expect(getAuthErrorMessage("unable_to_create_user")).toContain(
      "Không tạo được tài khoản",
    );
  });
});
