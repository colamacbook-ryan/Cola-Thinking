import Link from "next/link";

export const metadata = {
  title: "Điều khoản sử dụng — Cola-Thinking",
  description: "Điều khoản sử dụng dịch vụ Cola-Thinking.",
};

/**
 * Điều khoản sử dụng — nội dung thật, viết theo đúng app hiện tại:
 * tài khoản Email/Google, SĐT bắt buộc sau đăng nhập lần đầu, nội dung
 * mindmap thuộc về user, dịch vụ miễn phí, giấy phép PolyForm Noncommercial.
 * Cập nhật lần cuối: 04/12/2026.
 */
export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <p className="mb-6 text-sm"><Link href="/" className="text-ink-2 hover:text-ink">← Cola-Thinking</Link></p>
      <h1 className="text-3xl font-semibold tracking-tight">Điều khoản sử dụng</h1>
      <p className="mt-2 text-sm text-ink-2">
        Cập nhật lần cuối: 04/12/2026. Dịch vụ do La Hồng Cơ vận hành, liên
        hệ:{" "}
        <a
          href="mailto:cola.mkt@gmail.com"
          className="font-medium text-accent-ink underline underline-offset-2"
        >
          cola.mkt@gmail.com
        </a>
        .
      </p>

      <section className="mt-8">
        <h2 className="text-xl font-semibold tracking-tight">1. Dịch vụ là gì</h2>
        <p className="mt-2 text-[15px] leading-7 text-ink-2">
          Cola-Thinking là ứng dụng web vẽ ý tưởng dạng mindmap / sơ đồ kéo
          thả: bạn tạo dự án, thêm node, nối dây, ghi chú thích, rồi xuất
          thành ảnh PNG, PDF hoặc file JSON. Dịch vụ hiện được cung cấp miễn
          phí; nếu sau này có gói trả phí, chúng tôi sẽ thông báo trước và
          không tự động thu tiền tài khoản đang dùng miễn phí.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold tracking-tight">2. Tài khoản</h2>
        <p className="mt-2 text-[15px] leading-7 text-ink-2">
          Bạn đăng ký bằng email + mật khẩu, hoặc đăng nhập bằng tài khoản
          Google. Bạn chịu trách nhiệm giữ mật khẩu của mình và mọi hoạt
          động xảy ra trên tài khoản đó. Sau khi đăng nhập lần đầu, bạn cần
          nhập số điện thoại thì mới dùng được bảng điều khiển. Nếu quên mật
          khẩu, bạn tự đặt lại qua trang{" "}
          <Link href="/forgot-password" className="underline">
            Quên mật khẩu
          </Link>{" "}
          — link đặt lại chỉ dùng 1 lần và hết hạn sau 1 giờ. Mỗi người chỉ
          dùng 1 tài khoản; không chia sẻ tài khoản cho người khác.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold tracking-tight">3. Nội dung của bạn</h2>
        <p className="mt-2 text-[15px] leading-7 text-ink-2">
          Mọi dự án, node, dây và chú thích bạn tạo đều thuộc về bạn. Chúng
          tôi chỉ lưu trữ và hiển thị nội dung đó để vận hành dịch vụ — không
          dùng nội dung của bạn để quảng cáo, không bán, không chia sẻ cho
          bên thứ ba, trừ khi pháp luật yêu cầu. Bạn chịu trách nhiệm về tính
          hợp pháp của nội dung mình đưa lên.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold tracking-tight">4. Sử dụng đúng mục đích</h2>
        <p className="mt-2 text-[15px] leading-7 text-ink-2">
          Bạn đồng ý không dùng dịch vụ để vi phạm pháp luật, xâm phạm quyền
          của người khác, phát tán mã độc, hoặc dò quét / tấn công hệ thống
          (bao gồm dò mật khẩu hàng loạt — hệ thống sẽ tạm khóa tài khoản
          hoặc địa chỉ IP thử sai quá nhiều lần). Chúng tôi có quyền tạm khóa
          hoặc xóa tài khoản vi phạm sau khi đã thông báo qua email đăng ký.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold tracking-tight">5. Giới hạn trách nhiệm</h2>
        <p className="mt-2 text-[15px] leading-7 text-ink-2">
          Dịch vụ được cung cấp &ldquo;như hiện có&rdquo;. Chúng tôi cố gắng
          giữ dịch vụ ổn định và không mất dữ liệu, nhưng không cam kết dịch
          vụ không bao giờ gián đoạn. Bạn nên tự xuất file JSON/PNG/PDF để
          sao lưu các sơ đồ quan trọng. Trong mọi trường hợp, trách nhiệm của
          chúng tôi không vượt quá số tiền bạn đã trả cho dịch vụ (hiện là
          0 đồng vì dịch vụ đang miễn phí).
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold tracking-tight">6. Giấy phép mã nguồn</h2>
        <p className="mt-2 text-[15px] leading-7 text-ink-2">
          Mã nguồn Cola-Thinking được công bố theo giấy phép PolyForm
          Noncommercial 1.0.0 — chỉ dùng cho mục đích phi thương mại (học
          tập, nghiên cứu, cá nhân). Mọi hình thức sao chép, phân phối hay
          dùng để kinh doanh đều cần xin phép trước.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold tracking-tight">7. Thay đổi điều khoản</h2>
        <p className="mt-2 text-[15px] leading-7 text-ink-2">
          Khi điều khoản thay đổi, chúng tôi cập nhật ngày ở đầu trang này.
          Thay đổi lớn sẽ được thông báo qua email đăng ký. Tiếp tục dùng
          dịch vụ sau khi điều khoản mới có hiệu lực nghĩa là bạn đồng ý với
          điều khoản mới.
        </p>
      </section>

      <p className="mt-10 text-sm text-ink-2">
        Xem thêm:{" "}
        <Link href="/privacy" className="font-medium text-accent-ink underline underline-offset-2">
          Chính sách bảo mật
        </Link>
      </p>
    </main>
  );
}
