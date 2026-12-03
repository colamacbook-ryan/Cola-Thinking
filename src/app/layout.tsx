import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cola-Thinking — Sơ đồ kéo thả kiểu n8n",
  description:
    "SaaS vẽ mindmap / sơ đồ kéo thả kiểu n8n: node có icon + màu theo loại, dây có hướng, chú thích, xuất PNG / PDF / JSON.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased">
        {children}
      </body>
    </html>
  );
}
