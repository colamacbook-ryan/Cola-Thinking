import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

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
      <body
        className={`${inter.variable} min-h-screen bg-canvas font-sans text-ink antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
