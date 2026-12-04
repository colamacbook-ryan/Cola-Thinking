/**
 * Gửi email qua SMTP (nhóm P0, 04/12/2026).
 *
 * Cấu hình bằng biến môi trường — KHÔNG ghi mật khẩu/app-password vào code:
 *   SMTP_HOST (vd smtp.gmail.com), SMTP_PORT (465 = SSL, 587 = STARTTLS),
 *   SMTP_USER (địa chỉ Gmail công ty), SMTP_PASS (app password 16 ký tự,
 *   tạo sau khi bật 2FA cho tài khoản đó), SMTP_FROM (vd "Cola-Thinking
 *   <...@gmail.com>").
 * Chưa cấu hình đủ thì isMailConfigured() = false và mọi hàm gửi trả về
 * { ok: false, reason: "mail-not-configured" } thay vì ném lỗi — app vẫn
 * chạy bình thường, chỉ không gửi được email (luồng quên mật khẩu vẫn trả
 * thông báo chung như đã gửi, không lộ user có tồn tại không).
 *
 * VPS hiện chưa có MTA nào (kiểm 04/12: postfix inactive, không có
 * sendmail, không cổng 25/465/587 nào lắng nghe) nên dùng Gmail SMTP.
 */
import nodemailer from "nodemailer";

export interface MailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

export function getMailConfig(): MailConfig | null {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;
  const port = Number(process.env.SMTP_PORT ?? "465") || 465;
  return {
    host,
    port,
    user,
    pass,
    from: process.env.SMTP_FROM?.trim() || user,
  };
}

export function isMailConfigured(): boolean {
  return getMailConfig() !== null;
}

export interface SendMailResult {
  ok: boolean;
  /** "mail-not-configured" | "send-failed" — không bao giờ chứa secret. */
  reason?: string;
}

function buildTransporter(config: MailConfig) {
  return nodemailer.createTransport({
    host: config.host,
    // Cổng 465 = SSL ngay từ đầu; các cổng khác (587) dùng STARTTLS.
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.pass },
  });
}

async function sendMail(options: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<SendMailResult> {
  const config = getMailConfig();
  if (!config) return { ok: false, reason: "mail-not-configured" };
  try {
    const transporter = buildTransporter(config);
    await transporter.sendMail({
      from: config.from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });
    return { ok: true };
  } catch (error) {
    // Chỉ log loại lỗi, không log nội dung/tham số (có thể chứa token).
    console.error("[mail] gui email that bai:", (error as Error)?.message ?? "unknown");
    return { ok: false, reason: "send-failed" };
  }
}

/** Nội dung email đặt lại mật khẩu — tiếng Việt, link hết hạn sau 1 giờ. */
export function buildResetPasswordEmail(resetUrl: string): {
  subject: string;
  text: string;
  html: string;
} {
  const subject = "Cola-Thinking — Đặt lại mật khẩu";
  const text =
    "Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Cola-Thinking.\n\n" +
    `Bấm vào link sau để đặt mật khẩu mới (link chỉ dùng 1 lần, hết hạn sau 1 giờ):\n${resetUrl}\n\n` +
    "Nếu bạn không yêu cầu việc này, hãy bỏ qua email này — mật khẩu của bạn vẫn không đổi.";
  const html =
    `<p>Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Cola-Thinking.</p>` +
    `<p><a href="${resetUrl}">Bấm vào đây để đặt mật khẩu mới</a> (link chỉ dùng 1 lần, hết hạn sau 1 giờ).</p>` +
    `<p>Nếu bạn không yêu cầu việc này, hãy bỏ qua email này — mật khẩu của bạn vẫn không đổi.</p>`;
  return { subject, text, html };
}

export async function sendResetPasswordEmail(
  to: string,
  resetUrl: string,
): Promise<SendMailResult> {
  const email = buildResetPasswordEmail(resetUrl);
  return sendMail({ to, ...email });
}
