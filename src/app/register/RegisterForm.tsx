"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import GoogleSignInButton from "@/components/auth/google-signin-button";
import AuthErrorBanner from "../AuthErrorBanner";

export default function RegisterForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Mật khẩu phải dài ít nhất 8 ký tự.");
      return;
    }
    setBusy(true);
    const { error } = await authClient.signUp.email({ email, password, name });
    setBusy(false);
    if (error) {
      setError("Không tạo được tài khoản — email này có thể đã được dùng.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto mt-16 w-full max-w-sm px-4">
      <AuthErrorBanner />
      <h1 className="text-2xl font-bold">Tạo tài khoản</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Đã có tài khoản?{" "}
        <Link href="/login" className="font-medium text-zinc-900 underline">
          Đăng nhập
        </Link>
      </p>

      {googleEnabled && (
        <div className="mt-6">
          <GoogleSignInButton label="Đăng ký bằng Google" />
          <p className="mt-2 text-center text-xs text-zinc-500">
            Bằng việc tiếp tục, bạn đồng ý với{" "}
            <Link href="/terms" className="underline">
              Điều khoản sử dụng
            </Link>{" "}
            và{" "}
            <Link href="/privacy" className="underline">
              Chính sách bảo mật
            </Link>{" "}
            của Cola-Thinking.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Tên hiển thị
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            autoComplete="name"
          />
        </label>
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
        <label className="flex flex-col gap-1 text-sm font-medium">
          Mật khẩu (ít nhất 8 ký tự)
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
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-2 rounded-lg bg-zinc-900 py-2.5 font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {busy ? "Đang tạo tài khoản…" : "Tạo tài khoản"}
        </button>
      </form>
    </div>
  );
}
