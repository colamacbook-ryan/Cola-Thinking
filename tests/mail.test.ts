/**
 * Test gửi mail (nhóm P0) — template email đặt lại mật khẩu + trạng thái
 * cấu hình SMTP. Không gửi mail thật trong test.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildResetPasswordEmail,
  getMailConfig,
  isMailConfigured,
} from "@/lib/mail";

describe("mail", () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"]) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("chưa cấu hình SMTP thì isMailConfigured() = false, không ném lỗi", () => {
    expect(isMailConfigured()).toBe(false);
    expect(getMailConfig()).toBeNull();
  });

  it("thiếu SMTP_PASS thì vẫn coi là chưa cấu hình", () => {
    process.env.SMTP_HOST = "smtp.gmail.com";
    process.env.SMTP_USER = "a@gmail.com";
    expect(isMailConfigured()).toBe(false);
  });

  it("đủ SMTP_* thì cấu hình hợp lệ, cổng 465 = SSL", () => {
    process.env.SMTP_HOST = "smtp.gmail.com";
    process.env.SMTP_PORT = "465";
    process.env.SMTP_USER = "a@gmail.com";
    process.env.SMTP_PASS = "xxxx xxxx xxxx xxxx";
    const config = getMailConfig();
    expect(config).not.toBeNull();
    expect(config!.host).toBe("smtp.gmail.com");
    expect(config!.port).toBe(465);
    expect(isMailConfigured()).toBe(true);
  });

  it("template email tiếng Việt, chứa link reset + hạn 1 giờ", () => {
    const url = "https://mm.genos.top/reset-password?token=ABC";
    const email = buildResetPasswordEmail(url);
    expect(email.subject).toContain("Đặt lại mật khẩu");
    expect(email.text).toContain(url);
    expect(email.text).toContain("1 giờ");
    expect(email.html).toContain(url);
    expect(email.html).toContain("1 giờ");
  });
});
