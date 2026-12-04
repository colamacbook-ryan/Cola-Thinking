import type { Metadata } from "next";
import Link from "next/link";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { AuthShell, ErrorBox, btnPrimary } from "@/components/ui";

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
    <AuthShell title="Không đăng nhập được">
      <ErrorBox>{message}</ErrorBox>
      <Link href="/login" className={btnPrimary + " mt-5 w-full"}>
        Quay về đăng nhập
      </Link>
    </AuthShell>
  );
}
