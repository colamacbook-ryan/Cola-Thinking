import { describe, expect, it } from "vitest";
import { isValidVietnamesePhone, normalizePhone } from "../src/lib/phone";

describe("normalizePhone", () => {
  it("giữ nguyên SĐT 10 số", () => {
    expect(normalizePhone("0909198823")).toBe("0909198823");
  });
  it("đổi +84 về đầu 0", () => {
    expect(normalizePhone("+84909198823")).toBe("0909198823");
    expect(normalizePhone("84909198823")).toBe("0909198823");
  });
  it("bỏ khoảng trắng và gạch ngang", () => {
    expect(normalizePhone("0909 198 823")).toBe("0909198823");
    expect(normalizePhone("0909-198-823")).toBe("0909198823");
  });
  it("trả null khi thiếu/thừa số", () => {
    expect(normalizePhone("09091988")).toBeNull();
    expect(normalizePhone("09091988234")).toBeNull();
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
  });
});

describe("isValidVietnamesePhone", () => {
  it("chấp nhận đầu số di động VN", () => {
    expect(isValidVietnamesePhone("0909198823")).toBe(true);
    expect(isValidVietnamesePhone("0987654321")).toBe(true);
    expect(isValidVietnamesePhone("0861234567")).toBe(true);
  });
  it("từ chối đầu số máy bàn / không hợp lệ", () => {
    expect(isValidVietnamesePhone("0241234567")).toBe(false); // máy bàn Hà Nội
    expect(isValidVietnamesePhone("0281234567")).toBe(false); // máy bàn TP.HCM
    expect(isValidVietnamesePhone("0123456789")).toBe(false);
    expect(isValidVietnamesePhone("09091988")).toBe(false);
  });
});
