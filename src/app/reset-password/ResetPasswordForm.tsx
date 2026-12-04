"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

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
      <div className="mx-auto mt-16 w-full max-w-sm px-4">
        <h1 className="text-2xl font-bold">Link không hợp lệ</h1>
        <p className="mt-3 text-sm text-zinc-600">
          Link đặt lại mật khẩu thiếu mã xác nhận. Vui lòng mở lại link trong
          email, hoặc yêu cầu link mới.
        </p>
        <p className="mt-4 text-sm">
          <Link
            href="/forgot-password"
            className="font-medium text-zinc-900 underline"
          >
            Yêu cầu link mới
          </Link>
        </p>
      </div>
    );
  }

  if (done) {
    return (
      <div className="mx-auto mt-16 w-full max-w-sm px-4">
        <h1 className="text-2xl font-bold">Đặt lại mật khẩu thành công</h1>
        <p className="mt-3 text-sm text-zinc-600">
          Mật khẩu của bạn đã được đổi. Các phiên đăng nhập khác đã bị đăng
          xuất — hãy đăng nhập lại bằng mật khẩu mới.
        </p>
        <p className="mt-4 text-sm">
          <Link href="/login" className="font-medium text-zinc-900 underline">
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-16 w-full max-w-sm px-4">
      <h1 className="text-2xl font-bold">Đặt mật khẩu mới</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Link này chỉ dùng 1 lần và hết hạn sau 1 giờ kể từ lúc yêu cầu.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Mật khẩu mới (ít nhất 8 ký tự)
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            autoComplete="new-password"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Nhập lại mật khẩu mới
          <input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            autoComplete="new-password"
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-2 rounded-lg bg-zinc-900 py-2.5 font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {busy ? "Đang đổi mật khẩu…" : "Đổi mật khẩu"}
        </button>
      </form>
    </div>
  );
}
