export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { Logo, btnGhost, btnPrimary, btnSecondary, cardCls, cx } from "@/components/ui";
import DemoMindmap from "@/components/DemoMindmap";

const FEATURES = [
  {
    icon: "▦",
    title: "20 loại node",
    text: "Kích hoạt, Webhook, HTTP/API, Code, AI, Email… mỗi loại có icon và màu riêng, nhìn là biết vai trò.",
  },
  {
    icon: "→",
    title: "Dây có hướng",
    text: "Mũi tên rõ chiều, 3 kiểu cong / góc vuông / thẳng, nối được cả 4 phía của node.",
  },
  {
    icon: "i",
    title: "Chú thích riêng",
    text: "Bong bóng (i) màu kem kế bên từng node và dây — bấm mới mở, không lẫn vào sơ đồ.",
  },
  {
    icon: "◐",
    title: "Tự lưu, zoom, pan",
    text: "Sửa tới đâu lưu tới đó, không sợ mất. Zoom, pan, minimap đầy đủ như app vẽ chuyên nghiệp.",
  },
  {
    icon: "⤓",
    title: "Xuất PNG / PDF / JSON",
    text: "Ảnh PNG toàn bộ sơ đồ, PDF 1 trang, file JSON có cấu trúc để AI đọc hiểu ngay.",
  },
  {
    icon: "✦",
    title: "Sơ đồ đọc được bằng AI",
    text: "JSON xuất ra giữ nguyên node, dây, chú thích — đưa thẳng cho AI phân tích hoặc vẽ tiếp.",
  },
] as const;

const FAQS = [
  {
    q: "Cola-Thinking dùng để làm gì?",
    a: "Vẽ ý tưởng dự án dạng mindmap / sơ đồ kéo thả: quy trình làm việc, luồng chăm sóc khách, kiến trúc hệ thống — node có icon và màu theo loại, dây có hướng, chú thích riêng từng node và dây.",
  },
  {
    q: "Có miễn phí không?",
    a: "Có. Gói Free dùng được ngay sau khi tạo tài khoản, không cần thẻ. Gói Pro đang cập nhật — giá và tính năng sẽ công bố sau.",
  },
  {
    q: "Dữ liệu của tôi có bị xem không?",
    a: "Không. Sơ đồ thuộc về bạn, chỉ bạn (và admin hệ thống khi cần hỗ trợ kỹ thuật) mới xem được. Xem chi tiết trong Chính sách bảo mật.",
  },
  {
    q: "Xuất file ra định dạng nào?",
    a: "Ảnh PNG toàn bộ sơ đồ, PDF 1 trang, và file JSON có cấu trúc để AI đọc hiểu ngay.",
  },
  {
    q: "Tôi quên mật khẩu thì sao?",
    a: "Bấm “Quên mật khẩu?” ở trang đăng nhập, nhập email đăng ký để nhận link đặt lại (hết hạn sau 1 giờ, dùng 1 lần).",
  },
] as const;

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link href="/" aria-label="Cola-Thinking — về trang chủ">
            <Logo />
          </Link>
          <nav className="ml-2 hidden items-center gap-1 text-sm text-ink-2 md:flex">
            <a href="#features" className="rounded-lg px-3 py-1.5 hover:bg-hover hover:text-ink">
              Tính năng
            </a>
            <a href="#pricing" className="rounded-lg px-3 py-1.5 hover:bg-hover hover:text-ink">
              Bảng giá
            </a>
            <a href="#faq" className="rounded-lg px-3 py-1.5 hover:bg-hover hover:text-ink">
              FAQ
            </a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/login" className={btnGhost}>
              Đăng nhập
            </Link>
            <Link href="/register" className={btnPrimary}>
              Bắt đầu miễn phí
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-16 sm:pt-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-accent-ink">
              Mindmap · Sơ đồ kéo thả
            </p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight sm:text-[44px] sm:leading-[1.1]">
              Vẽ ý tưởng thành sơ đồ, rõ như nhìn thấy.
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-ink-2">
              Node có icon và màu theo loại, dây có hướng, chú thích riêng từng
              node — xuất PNG, PDF và JSON để AI đọc hiểu ngay.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/register" className={cx(btnPrimary, "w-full px-6 py-2.5 sm:w-auto")}>
                Tạo tài khoản miễn phí
              </Link>
              <a href="#demo" className={cx(btnSecondary, "w-full px-6 py-2.5 sm:w-auto")}>
                Xem sơ đồ mẫu
              </a>
            </div>
            <p className="mt-3 text-xs text-ink-3">Miễn phí — không cần thẻ tín dụng.</p>
          </div>

          {/* Demo mindmap sống */}
          <div id="demo" className="mx-auto mt-12 max-w-3xl scroll-mt-20">
            <DemoMindmap />
          </div>
        </section>

        {/* Tính năng */}
        <section id="features" className="scroll-mt-20 border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight">Mọi thứ cần để vẽ một sơ đồ rõ ràng</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-2">
              Không thừa tính năng. Mỗi thứ trong danh sách này đều phục vụ một
              việc: để người khác nhìn sơ đồ là hiểu ngay.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <article key={f.title} className={cx(cardCls, "p-5")}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-lg text-accent-ink">
                    {f.icon}
                  </span>
                  <h3 className="mt-3 text-[15px] font-semibold">{f.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-2">{f.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Bảng giá */}
        <section id="pricing" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight">Bảng giá</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-2">
              Bắt đầu miễn phí. Gói Pro đang cập nhật — giá sẽ công bố sau.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <article className={cx(cardCls, "p-6")}>
                <h3 className="text-[15px] font-semibold">Free</h3>
                <p className="mt-2">
                  <span className="text-3xl font-semibold tracking-tight">0đ</span>
                  <span className="ml-1 text-sm text-ink-2">/ mãi mãi</span>
                </p>
                <ul className="mt-5 space-y-2 text-sm text-ink-2">
                  <li>✓ Tạo dự án, vẽ không giới hạn node</li>
                  <li>✓ Đủ 20 loại node, 3 kiểu dây</li>
                  <li>✓ Chú thích từng node và dây</li>
                  <li>✓ Xuất PNG / PDF / JSON</li>
                  <li>✓ Tự lưu, zoom, pan, minimap</li>
                </ul>
                <Link href="/register" className={cx(btnSecondary, "mt-6 w-full")}>
                  Dùng Free ngay
                </Link>
              </article>
              <article className={cx(cardCls, "border-accent/40 p-6")}>
                <div className="flex items-center gap-2">
                  <h3 className="text-[15px] font-semibold">Pro</h3>
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-ink">
                    Đang cập nhật
                  </span>
                </div>
                <p className="mt-2">
                  <span className="text-3xl font-semibold tracking-tight">—</span>
                  <span className="ml-1 text-sm text-ink-2">giá đang cập nhật</span>
                </p>
                <ul className="mt-5 space-y-2 text-sm text-ink-2">
                  <li>✓ Mọi tính năng của Free</li>
                  <li>· Tính năng nâng cao — đang cập nhật</li>
                  <li>· Giới hạn và quyền dùng chung — đang cập nhật</li>
                </ul>
                <Link href="/register" className={cx(btnPrimary, "mt-6 w-full")}>
                  Dùng Free trước
                </Link>
              </article>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-line bg-surface">
          <div className="mx-auto max-w-3xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight">Câu hỏi thường gặp</h2>
            <div className="mt-8 space-y-4">
              {FAQS.map((f) => (
                <article key={f.q} className={cx(cardCls, "p-5")}>
                  <h3 className="text-[15px] font-semibold">{f.q}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-2">{f.a}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* CTA cuối */}
        <section className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center">
            <h2 className="text-2xl font-semibold tracking-tight">
              Sơ đồ đầu tiên chỉ mất 1 phút.
            </h2>
            <Link href="/register" className={cx(btnPrimary, "mt-6 px-6 py-2.5")}>
              Tạo tài khoản miễn phí
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Logo />
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-ink-2">
              Vẽ ý tưởng dự án dạng mindmap / sơ đồ kéo thả.
            </p>
          </div>
          <nav className="flex gap-12 text-sm">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-3">
                Sản phẩm
              </span>
              <a href="#features" className="text-ink-2 hover:text-ink">Tính năng</a>
              <a href="#pricing" className="text-ink-2 hover:text-ink">Bảng giá</a>
              <a href="#faq" className="text-ink-2 hover:text-ink">FAQ</a>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-3">
                Pháp lý
              </span>
              <Link href="/terms" className="text-ink-2 hover:text-ink">Điều khoản sử dụng</Link>
              <Link href="/privacy" className="text-ink-2 hover:text-ink">Chính sách bảo mật</Link>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-3">
                Liên hệ
              </span>
              <a href="mailto:cola.mkt@gmail.com" className="text-ink-2 hover:text-ink">
                cola.mkt@gmail.com
              </a>
            </div>
          </nav>
        </div>
        <div className="border-t border-line">
          <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-ink-3">
            © 2026 Cola-Thinking. Vận hành bởi La Hồng Cơ.
          </p>
        </div>
      </footer>
    </div>
  );
}
