"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { isValidVietnamesePhone, normalizePhone } from "@/lib/phone";
import { AuthShell, ErrorBox, btnPrimary, inputCls, labelCls } from "@/components/ui";

export default function PhoneForm() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!isValidVietnamesePhone(phone)) {
      setError("Số điện thoại không hợp lệ — nhập SĐT di động Việt Nam 10 số (vd 0909198823).");
      return;
    }
    setBusy(true);
    const res = await fetch("/api/me/phone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: normalizePhone(phone) }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Không lưu được số điện thoại. Vui lòng thử lại.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell
      title="Nhập số điện thoại"
      subtitle="Trước khi dùng Cola-Thinking, bạn cần nhập số điện thoại. Số này chỉ dùng để liên hệ khi cần."
    >
      <div className="mb-5 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2.5 text-sm text-warning">
        Hiện chưa gửi mã xác thực SMS; bước xác thực OTP sẽ được bổ sung sau.
        Nhập xong là dùng được ngay.
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className={labelCls}>
          Số điện thoại
          <input
            type="tel"
            required
            inputMode="tel"
            placeholder="0909198823"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inputCls}
            autoComplete="tel"
          />
        </label>
        {error && <ErrorBox>{error}</ErrorBox>}
        <button type="submit" disabled={busy} className={btnPrimary}>
          {busy ? "Đang lưu…" : "Lưu và tiếp tục"}
        </button>
      </form>
    </AuthShell>
  );
}
