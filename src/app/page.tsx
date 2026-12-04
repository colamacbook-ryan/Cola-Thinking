export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <h1 className="text-4xl font-bold tracking-tight">Cola-Thinking</h1>
      <p className="mt-4 text-lg text-zinc-600">
        Vẽ ý tưởng dự án dạng mindmap / sơ đồ kéo thả kiểu n8n — node có icon
        và màu theo loại, dây có hướng, chú thích riêng từng node và dây, xuất
        PNG, PDF và JSON để AI đọc hiểu ngay.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/login"
          className="rounded-lg bg-zinc-900 px-6 py-3 font-medium text-white hover:bg-zinc-700"
        >
          Đăng nhập
        </Link>
        <Link
          href="/register"
          className="rounded-lg border border-zinc-300 bg-white px-6 py-3 font-medium hover:bg-zinc-100"
        >
          Tạo tài khoản miễn phí
        </Link>
      </div>
      <ul className="mt-12 grid w-full gap-3 text-left sm:grid-cols-2">
        {[
          "20 loại node: Kích hoạt, Webhook, HTTP/API, Code, AI, Email…",
          "Dây có mũi tên, 3 kiểu cong / góc vuông / thẳng, nối 4 phía",
          "Chú thích bong bóng (i) riêng từng node và dây",
          "Tự lưu, zoom, pan, xuất PNG / PDF 1 trang / JSON",
        ].map((item) => (
          <li key={item} className="rounded-lg border bg-white p-4 text-sm">
            {item}
          </li>
        ))}
      </ul>
      <footer className="mt-12 text-sm text-zinc-500">
        <Link href="/terms" className="underline">
          Điều khoản sử dụng
        </Link>
        {" · "}
        <Link href="/privacy" className="underline">
          Chính sách bảo mật
        </Link>
        {" · "}
        Liên hệ:{" "}
        <a href="mailto:cola.mkt@gmail.com" className="underline">
          cola.mkt@gmail.com
        </a>
      </footer>
    </main>
  );
}
