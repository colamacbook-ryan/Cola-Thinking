import type { Metadata } from "next";
import Link from "next/link";
import { getAuthErrorMessage } from "@/lib/auth-errors";

// Trang lỗi OAuth tập trung: mọi lỗi đăng nhập Google không có
// errorCallbackURL riêng đều về đây (onAPIError.errorURL trong auth.ts).
// Không index trang lỗi lên công cụ tìm kiếm.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Không đăng nhập được — Cola-Thinking",
};

export const dynamic = "force-dynamic";

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  // Chỉ hiện thông báo trong allowlist — không bao giờ render trực tiếp
  // chuỗi ?error= từ URL (chống spoofing).
  const message = getAuthErrorMessage(error);

  return (
    <main className="mx-auto mt-16 w-full max-w-sm px-4 text-center">
      <h1 className="text-2xl font-bold">Không đăng nhập được</h1>
      <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {message}
      </p>
      <Link
        href="/login"
        className="mt-6 inline-block rounded-lg bg-zinc-900 px-6 py-2.5 font-medium text-white hover:bg-zinc-700"
      >
        Quay về đăng nhập
      </Link>
    </main>
  );
}
