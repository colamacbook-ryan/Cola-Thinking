/**
 * Chuẩn hóa + kiểm tra số điện thoại Việt Nam.
 *
 * Quy tắc: chấp nhận "0909198823", "+84909198823", "84909198823",
 * "0909 198 823" (khoảng trắng/gạch). Kết quả chuẩn hóa: "0909198823"
 * (10 số, bắt đầu bằng 0). Đầu 84/ +84 được đổi về đầu 0.
 * Số máy bàn / đầu số không hợp lệ bị từ chối.
 */

const MOBILE_PREFIXES = [
  "086", "088", "089", // Viettel/Vina/Mobi đầu mới
  "096", "097", "098", "032", "033", "034", "035", "036", "037", "038", "039",
  "090", "093", "070", "079", "077", "076", "078",
  "091", "094", "083", "084", "085", "081", "082",
  "092", "056", "058", "059",
];

/** Chuẩn hóa về dạng 10 số bắt đầu bằng 0, hoặc null nếu không thể. */
export function normalizePhone(raw: string): string | null {
  if (!raw) return null;
  let digits = raw.replace(/[^\d]/g, "");
  if (digits.startsWith("84") && digits.length === 11) {
    digits = "0" + digits.slice(2);
  } else if (digits.startsWith("0084") && digits.length === 13) {
    digits = "0" + digits.slice(4);
  }
  if (!/^\d{10}$/.test(digits)) return null;
  if (!digits.startsWith("0")) return null;
  return digits;
}

/** true khi là SĐT di động VN hợp lệ (đầu số di động + đủ 10 số). */
export function isValidVietnamesePhone(raw: string): boolean {
  const phone = normalizePhone(raw);
  if (!phone) return false;
  return MOBILE_PREFIXES.some((prefix) => phone.startsWith(prefix));
}
