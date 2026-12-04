/**
 * Thông báo lỗi OAuth tập trung — dùng chung cho /login, /register và
 * /auth/error.
 *
 * CHỐNG SPOOFING: mã lỗi trong URL (?error=...) do kẻ tấn công điều khiển
 * được hoàn toàn — tuyệt đối KHÔNG render trực tiếp chuỗi đó ra trang.
 * Chỉ tra cứu trong allowlist dưới đây; mã lạ hoặc thiếu thì rơi về
 * thông báo mặc định. Mã lỗi BetterAuth trả về có thể là chữ thường
 * (account_not_linked, từ OAuth callback) hoặc chữ hoa
 * (ACCOUNT_NOT_LINKED, từ APIError trong hook chống Pre-hijacking) nên
 * chuẩn hóa về chữ thường trước khi tra cứu.
 */

const MESSAGES: Record<string, string> = {
  account_not_linked:
    "Tài khoản Google này chưa liên kết với tài khoản Cola-Thinking. Vui lòng đăng nhập bằng email/mật khẩu rồi thử lại.",
  unable_to_link_account:
    "Không liên kết được tài khoản Google. Vui lòng thử lại hoặc đăng nhập bằng email/mật khẩu.",
  account_already_linked_to_different_user:
    "Tài khoản Google này đã liên kết với một tài khoản khác.",
  email_does_not_match:
    "Email của tài khoản Google không khớp với tài khoản Cola-Thinking.",
  email_not_verified:
    "Google chưa xác minh email này. Vui lòng xác minh email trên Google rồi thử lại.",
  email_not_found:
    "Google không trả về email cho tài khoản này. Vui lòng thử lại.",
  access_denied: "Bạn đã hủy đăng nhập bằng Google.",
  state_mismatch:
    "Phiên đăng nhập đã hết hạn hoặc không khớp. Vui lòng thử đăng nhập lại.",
  state_not_found:
    "Phiên đăng nhập đã hết hạn hoặc không khớp. Vui lòng thử đăng nhập lại.",
  state_invalid:
    "Phiên đăng nhập không hợp lệ. Vui lòng thử đăng nhập lại.",
  no_code: "Google không trả về mã xác nhận. Vui lòng thử lại.",
  invalid_code: "Mã xác nhận của Google không hợp lệ. Vui lòng thử lại.",
  unable_to_get_user_info:
    "Không lấy được thông tin từ Google. Vui lòng thử lại.",
  unable_to_create_user:
    "Không tạo được tài khoản từ Google. Vui lòng thử lại hoặc đăng ký bằng email.",
  oauth_provider_not_found:
    "Đăng nhập bằng Google hiện chưa khả dụng. Vui lòng đăng nhập bằng email/mật khẩu.",
  issuer_mismatch: "Google trả về thông tin không khớp. Vui lòng thử lại.",
  signup_disabled: "Đăng ký tài khoản mới hiện đã tắt.",
  internal_server_error:
    "Có lỗi hệ thống khi đăng nhập bằng Google. Vui lòng thử lại sau.",
};

export const DEFAULT_AUTH_ERROR_MESSAGE =
  "Đăng nhập bằng Google không thành công, vui lòng thử lại.";

/** Trả thông báo tiếng Việt an toàn cho mã lỗi OAuth; mã lạ → mặc định. */
export function getAuthErrorMessage(error: string | null | undefined): string {
  if (!error) return DEFAULT_AUTH_ERROR_MESSAGE;
  return MESSAGES[error.trim().toLowerCase()] ?? DEFAULT_AUTH_ERROR_MESSAGE;
}
