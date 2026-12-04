"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import GoogleSignInButton from "@/components/auth/google-signin-button";
import { AuthShell, ErrorBox, btnPrimary, inputCls, labelCls } from "@/components/ui";
import AuthErrorBanner from "../AuthErrorBanner";

export default function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { error } = await authClient.signIn.email({ email, password });
    setBusy(false);
    if (error) {
      setError("Sai email hoặc mật khẩu. Vui lòng thử lại.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell
      title="Đăng nhập"
      subtitle={
        <>
          Chưa có tài khoản?{" "}
          <Link href="/register" className="font-medium text-accent-ink underline underline-offset-2">
            Đăng ký
          </Link>
        </>
      }
    >
      <AuthErrorBanner />
      {googleEnabled && (
        <div>
          <GoogleSignInButton label="Đăng nhập bằng Google" />
          <div className="my-5 flex items-center gap-3 text-xs text-ink-3">
            <span className="h-px flex-1 bg-line" />
            hoặc bằng email
            <span className="h-px flex-1 bg-line" />
          </div>
        </div>
      )}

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
        <label className={labelCls}>
          <span className="flex items-baseline justify-between">
            Mật khẩu
            <Link
              href="/forgot-password"
              className="text-xs font-normal text-ink-2 underline underline-offset-2 hover:text-ink"
            >
              Quên mật khẩu?
            </Link>
          </span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
            autoComplete="current-password"
          />
        </label>
        {error && <ErrorBox>{error}</ErrorBox>}
        <button type="submit" disabled={busy} className={btnPrimary}>
          {busy ? "Đang đăng nhập…" : "Đăng nhập"}
        </button>
      </form>
    </AuthShell>
  );
}
