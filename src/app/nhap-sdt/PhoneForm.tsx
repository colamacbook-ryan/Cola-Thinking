"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { isValidVietnamesePhone, normalizePhone } from "@/lib/phone";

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
    router.push("/bang-dieu-khien");
    router.refresh();
  }

  return (
    <div className="mx-auto mt-16 w-full max-w-sm px-4">
      <h1 className="text-2xl font-bold">Nhập số điện thoại</h1>
      <p className="mt-2 text-sm text-zinc-600">
        Trước khi dùng Cola-Thinking, bạn cần nhập số điện thoại. Số này chỉ
        dùng để liên hệ khi cần —{" "}
        <strong>
          hiện chưa gửi mã xác thực SMS; bước xác thực OTP sẽ được bổ sung sau
        </strong>
        . Nhập xong là dùng được ngay.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Số điện thoại
          <input
            type="tel"
            required
            inputMode="tel"
            placeholder="0909198823"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            autoComplete="tel"
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-2 rounded-lg bg-zinc-900 py-2.5 font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {busy ? "Đang lưu…" : "Lưu và tiếp tục"}
        </button>
      </form>
    </div>
  );
}
