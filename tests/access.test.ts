import { describe, expect, it } from "vitest";
import { canAccessProject, canAdminister, isAdmin } from "../src/lib/access";

const admin = { id: "u-admin", role: "admin", phone: "0909198823" };
const owner = { id: "u-1", role: "user", phone: "0909198823" };
const other = { id: "u-2", role: "user", phone: null };

describe("canAccessProject (OWASP A01)", () => {
  it("chưa đăng nhập thì không được", () => {
    expect(canAccessProject(null, "u-1")).toBe(false);
  });
  it("chủ dự án được mở dự án của mình", () => {
    expect(canAccessProject(owner, "u-1")).toBe(true);
  });
  it("user khác không được mở dự án người khác", () => {
    expect(canAccessProject(other, "u-1")).toBe(false);
  });
  it("admin được mở mọi dự án", () => {
    expect(canAccessProject(admin, "u-1")).toBe(true);
    expect(canAccessProject(admin, "u-2")).toBe(true);
  });
});

describe("isAdmin / canAdminister", () => {
  it("chỉ role admin mới quản trị", () => {
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(owner)).toBe(false);
    expect(canAdminister(other)).toBe(false);
    expect(canAdminister(null)).toBe(false);
  });
});
