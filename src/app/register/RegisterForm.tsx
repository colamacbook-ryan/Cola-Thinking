"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import GoogleSignInButton from "@/components/auth/google-signin-button";
import { AuthShell, ErrorBox, btnPrimary, inputCls, labelCls } from "@/components/ui";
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
    <AuthShell
      title="Tạo tài khoản"
      subtitle={
        <>
          Đã có tài khoản?{" "}
          <Link href="/login" className="font-medium text-accent-ink underline underline-offset-2">
            Đăng nhập
          </Link>
        </>
      }
    >
      <AuthErrorBanner />
      {googleEnabled && (
        <div>
          <GoogleSignInButton label="Đăng ký bằng Google" />
          <div className="my-5 flex items-center gap-3 text-xs text-ink-3">
            <span className="h-px flex-1 bg-line" />
            hoặc bằng email
            <span className="h-px flex-1 bg-line" />
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className={labelCls}>
          Tên hiển thị
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
            autoComplete="name"
          />
        </label>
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
        <label className={labelCls}>
          Mật khẩu (ít nhất 8 ký tự)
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
        {error && <ErrorBox>{error}</ErrorBox>}
        <button type="submit" disabled={busy} className={btnPrimary}>
          {busy ? "Đang tạo tài khoản…" : "Tạo tài khoản"}
        </button>
      </form>
    </AuthShell>
  );
}
