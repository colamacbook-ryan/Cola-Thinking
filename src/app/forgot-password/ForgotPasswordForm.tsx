"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthShell, ErrorBox, btnPrimary, inputCls, labelCls } from "@/components/ui";

/** Form yêu cầu link đặt lại mật khẩu — luôn hiện thông báo chung (không lộ email có tồn tại không). */
export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Không gửi được yêu cầu. Vui lòng thử lại sau.");
        return;
      }
      setDone(true);
    } catch {
      setError("Không gửi được yêu cầu. Vui lòng thử lại sau.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthShell
        title="Kiểm tra email của bạn"
        subtitle="Nếu email này có tài khoản, bạn sẽ nhận được link đặt lại mật khẩu trong vài phút. Link chỉ dùng 1 lần và hết hạn sau 1 giờ."
      >
        <Link href="/login" className="font-medium text-accent-ink underline underline-offset-2">
          Quay lại đăng nhập
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Quên mật khẩu"
      subtitle="Nhập email đăng ký — chúng tôi sẽ gửi link đặt lại mật khẩu cho bạn."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className={labelCls}>
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
            autoComplete="email"
          />
        </label>
        {error && <ErrorBox>{error}</ErrorBox>}
        <button type="submit" disabled={busy} className={btnPrimary}>
          {busy ? "Đang gửi…" : "Gửi link đặt lại"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link href="/login" className="text-ink-2 underline underline-offset-2 hover:text-ink">
          Quay lại đăng nhập
        </Link>
      </p>
    </AuthShell>
  );
}
