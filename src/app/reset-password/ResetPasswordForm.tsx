"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthShell, ErrorBox, btnPrimary, inputCls, labelCls } from "@/components/ui";

/** Form đặt mật khẩu mới — token lấy từ ?token= trong link email. */
export default function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Mật khẩu phải dài ít nhất 8 ký tự.");
      return;
    }
    if (password !== confirm) {
      setError("Mật khẩu nhập lại không khớp.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Không đặt lại được mật khẩu.");
        return;
      }
      setDone(true);
    } catch {
      setError("Không đặt lại được mật khẩu. Vui lòng thử lại sau.");
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthShell
        title="Link không hợp lệ"
        subtitle="Link đặt lại mật khẩu thiếu mã xác nhận. Vui lòng mở lại link trong email, hoặc yêu cầu link mới."
      >
        <Link
          href="/forgot-password"
          className="font-medium text-accent-ink underline underline-offset-2"
        >
          Yêu cầu link mới
        </Link>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell
        title="Đặt lại mật khẩu thành công"
        subtitle="Mật khẩu của bạn đã được đổi. Các phiên đăng nhập khác đã bị đăng xuất — hãy đăng nhập lại bằng mật khẩu mới."
      >
        <Link href="/login" className="font-medium text-accent-ink underline underline-offset-2">
          Đăng nhập ngay
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Đặt mật khẩu mới"
      subtitle="Link này chỉ dùng 1 lần và hết hạn sau 1 giờ kể từ lúc yêu cầu."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className={labelCls}>
          Mật khẩu mới (ít nhất 8 ký tự)
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
            autoComplete="new-password"
          />
        </label>
        <label className={labelCls}>
          Nhập lại mật khẩu mới
          <input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={inputCls}
            autoComplete="new-password"
          />
        </label>
        {error && <ErrorBox>{error}</ErrorBox>}
        <button type="submit" disabled={busy} className={btnPrimary}>
          {busy ? "Đang đổi mật khẩu…" : "Đổi mật khẩu"}
        </button>
      </form>
    </AuthShell>
  );
}
