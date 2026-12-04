import Link from "next/link";

export const metadata = {
  title: "Chính sách bảo mật — Cola-Thinking",
  description: "Chính sách bảo mật của Cola-Thinking: dữ liệu nào được thu thập, lưu ở đâu, dùng làm gì, xóa ra sao.",
};

/**
 * Chính sách bảo mật — nội dung thật, viết theo đúng app hiện tại:
 * thu thập email/tên/SĐT/nội dung mindmap; lưu trên VPS công ty
 * (Google Cloud, Singapore); mật khẩu băm scrypt; chưa có nút tự xóa
 * tài khoản trong app — xóa qua admin (ghi đúng cơ chế hiện có).
 * Cập nhật lần cuối: 04/12/2026.
 */
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Chính sách bảo mật</h1>
      <p className="mt-2 text-sm text-zinc-500">
        Cập nhật lần cuối: 04/12/2026. Đơn vị vận hành: La Hồng Cơ, liên hệ:{" "}
        <a
          href="mailto:cola.mkt@gmail.com"
          className="font-medium text-zinc-900 underline"
        >
          cola.mkt@gmail.com
        </a>
        .
      </p>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">1. Chúng tôi thu thập gì</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Khi bạn đăng ký và dùng Cola-Thinking, chúng tôi thu thập:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-zinc-700">
          <li>
            <strong>Tài khoản:</strong> tên hiển thị, địa chỉ email, số điện
            thoại (bạn nhập sau lần đăng nhập đầu tiên).
          </li>
          <li>
            <strong>Nội dung bạn tạo:</strong> dự án, node, dây nối, chú
            thích và file xuất của bạn.
          </li>
          <li>
            <strong>Đăng nhập Google:</strong> nếu bạn chọn đăng nhập bằng
            Google, Google cung cấp cho chúng tôi tên, email và ảnh đại diện
            của bạn theo chính sách của Google.
          </li>
          <li>
            <strong>Dữ liệu kỹ thuật:</strong> địa chỉ IP và trình duyệt
            (user-agent) của phiên đăng nhập — dùng để giữ phiên và phát
            hiện đăng nhập bất thường.
          </li>
        </ul>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Chúng tôi không thu thập vị trí, danh bạ, hay dữ liệu ngoài những
          gì liệt kê ở trên. Chúng tôi không dùng quảng cáo theo dõi hành vi.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">2. Dữ liệu lưu ở đâu</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Dữ liệu được lưu trong cơ sở dữ liệu Postgres trên máy chủ riêng
          của chúng tôi (VPS Google Cloud, khu vực Singapore). Toàn bộ kết
          nối tới dịch vụ đều qua HTTPS. Mật khẩu của bạn không được lưu
          dạng chữ thường — chỉ lưu bản băm bằng thuật toán scrypt, không ai
          (kể cả quản trị viên) đọc được mật khẩu gốc của bạn.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">3. Dữ liệu dùng làm gì</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-zinc-700">
          <li>Vận hành tài khoản: đăng nhập, giữ phiên, đặt lại mật khẩu.</li>
          <li>
            Lưu và hiển thị các sơ đồ của bạn; xuất file theo yêu cầu của bạn.
          </li>
          <li>
            Gửi email đặt lại mật khẩu (khi bạn yêu cầu) và thông báo quan
            trọng về tài khoản.
          </li>
          <li>Bảo vệ dịch vụ: phát hiện và chặn dò mật khẩu hàng loạt.</li>
        </ul>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Chúng tôi không bán dữ liệu của bạn, không chia sẻ dữ liệu cho bên
          thứ ba vì mục đích quảng cáo, và không dùng nội dung sơ đồ của bạn
          để huấn luyện mô hình AI.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">4. Cookie</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Dịch vụ dùng 1 cookie phiên (session) để giữ bạn đăng nhập — không
          có cookie quảng cáo hay cookie theo dõi bên thứ ba. Xóa cookie
          phiên thì bạn sẽ bị đăng xuất.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">5. Xóa tài khoản và dữ liệu</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Hiện ứng dụng chưa có nút tự xóa tài khoản trong giao diện. Để xóa
          tài khoản và toàn bộ dữ liệu của bạn (dự án, sơ đồ, số điện thoại),
          hãy gửi email tới{" "}
          <a
            href="mailto:cola.mkt@gmail.com"
            className="font-medium text-zinc-900 underline"
          >
            cola.mkt@gmail.com
          </a>{" "}
          từ chính email đăng ký tài khoản — quản trị viên sẽ xóa và trả lời
          xác nhận. Xóa tài khoản là xóa vĩnh viễn, không khôi phục được.
          Bạn cũng có thể tự xuất file JSON/PNG/PDF để giữ lại sơ đồ của
          mình trước khi yêu cầu xóa.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">6. Quyền của bạn</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Bạn có quyền xem và sửa tên hiển thị, email, số điện thoại trong
          tài khoản của mình, yêu cầu bản sao dữ liệu, và yêu cầu xóa tài
          khoản như mục 5. Mọi yêu cầu gửi về cola.mkt@gmail.com sẽ được xử
          lý trong vòng 7 ngày làm việc.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">7. Thay đổi chính sách</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Khi chính sách thay đổi, chúng tôi cập nhật ngày ở đầu trang này.
          Thay đổi lớn sẽ được thông báo qua email đăng ký.
        </p>
      </section>

      <p className="mt-10 text-sm text-zinc-500">
        Xem thêm:{" "}
        <Link href="/terms" className="font-medium text-zinc-900 underline">
          Điều khoản sử dụng
        </Link>
      </p>
    </main>
  );
}
