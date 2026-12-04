"use client";

import { useState } from "react";
import Link from "next/link";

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
      <div className="mx-auto mt-16 w-full max-w-sm px-4">
        <h1 className="text-2xl font-bold">Kiểm tra email của bạn</h1>
        <p className="mt-3 text-sm text-zinc-600">
          Nếu email này có tài khoản, bạn sẽ nhận được link đặt lại mật khẩu
          trong vài phút. Link chỉ dùng 1 lần và hết hạn sau 1 giờ.
        </p>
        <p className="mt-4 text-sm text-zinc-600">
          <Link href="/login" className="font-medium text-zinc-900 underline">
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-16 w-full max-w-sm px-4">
      <h1 className="text-2xl font-bold">Quên mật khẩu</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Nhập email đăng ký — chúng tôi sẽ gửi link đặt lại mật khẩu cho bạn.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            autoComplete="email"
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-2 rounded-lg bg-zinc-900 py-2.5 font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {busy ? "Đang gửi…" : "Gửi link đặt lại"}
        </button>
      </form>
      <p className="mt-4 text-sm text-zinc-600">
        <Link href="/login" className="font-medium text-zinc-900 underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </div>
  );
}
